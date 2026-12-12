// Read-only Google Sheets shift schedule reader using Chrome's signed-in session.
// Prefers htmlview tables over gviz CSV because gviz drops teacher names in numeric-heavy columns.

const SHEET_ID_PATTERN = /^[\w-]{20,80}$/;
const MONTH_TAB_PATTERN = /^Tháng \d{1,2}\/\d{4}$/;

function decodeSheetTabName(rawName) {
  return String(rawName)
    .replace(/\\u([0-9a-f]{4})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\\//g, "/");
}

async function fetchTabGids(sheetBaseUrl, errors) {
  const gids = {};
  try {
    const response = await fetch(`${sheetBaseUrl}/htmlview`, { credentials: "include" });
    const html = await response.text();
    for (const match of html.matchAll(/name:\s*"([^"]+)"[^}]*?gid:\s*"?(\d+)"?/g)) {
      gids[decodeSheetTabName(match[1])] = match[2];
    }
  } catch (error) {
    errors.push(`htmlview: ${String(error?.message || error)}`);
  }
  return gids;
}

async function fetchTabHtmlTable(sheetBaseUrl, gid) {
  const response = await fetch(`${sheetBaseUrl}/htmlview/sheet?headers=false&gid=${gid}`, {
    credentials: "include",
  });
  const html = await response.text();
  const tableStart = html.indexOf("<table");
  const tableEnd = html.lastIndexOf("</table>");
  if (tableStart < 0 || tableEnd <= tableStart) {
    return null;
  }
  return html
    .slice(tableStart, tableEnd + 8)
    .replace(/\s(style|id|dir)="[^"]*"/g, "");
}

async function fetchTabCsv(sheetBaseUrl, tabName) {
  const url = `${sheetBaseUrl}/gviz/tq?tqx=out:csv&headers=0&sheet=${encodeURIComponent(tabName)}&range=A1:DZ400`;
  const response = await fetch(url, { credentials: "include" });
  return response.text();
}

export async function fetchShiftSchedule(sheetId, tabs) {
  const result = { html: {}, csv: {}, loi: [] };
  if (!SHEET_ID_PATTERN.test(String(sheetId))) {
    result.loi.push("Mã sheet lạ");
    return result;
  }

  const sheetBaseUrl = `https://docs.google.com/spreadsheets/d/${sheetId}`;
  const gids = await fetchTabGids(sheetBaseUrl, result.loi);

  for (const tabName of tabs || []) {
    if (!MONTH_TAB_PATTERN.test(String(tabName))) {
      result.loi.push("Tên tab lạ");
      continue;
    }

    if (gids[tabName]) {
      try {
        const tableHtml = await fetchTabHtmlTable(sheetBaseUrl, gids[tabName]);
        if (tableHtml) {
          result.html[tabName] = tableHtml;
          continue;
        }
      } catch (error) {
        result.loi.push(`${tabName} HTML: ${String(error?.message || error)}`);
      }
    }

    try {
      result.csv[tabName] = await fetchTabCsv(sheetBaseUrl, tabName);
    } catch (error) {
      result.loi.push(`${tabName} CSV: ${String(error?.message || error)}`);
    }
  }

  return result;
}
