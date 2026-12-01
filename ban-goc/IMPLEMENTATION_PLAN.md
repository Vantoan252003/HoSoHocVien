# IMPLEMENTATION PLAN — AI Teaching Copilot (Thầy Minh Piano)

> Bản 0.1 · 17/11/2026 · Căn cứ: `AI_COPILOT_PANCAKE_THAY_MINH_MASTER_SPEC_V1_0.md` (gọi tắt **MS**), `THAY_MINH_PIANO_DOMAIN_ONTOLOGY_AND_OPERATIONS_ARCHITECTURE_V1_0.md` (**DOM**), Hồ sơ bối cảnh (**CTX**), Vision (**VIS**).
> Tài liệu này là kế hoạch kỹ thuật, **không** phải chính sách. Mọi quyết định đều ghi trong `DECISION_LOG.md`.

## 1. Tóm tắt hiểu đúng (MS §19 bước 1)

**Bốn mục tiêu sản phẩm, theo thứ tự ưu tiên:**

1. **P0 – Cắt thời gian crawl lịch sử.** Context Panel hiện chỉ định cũ / lỗi cũ / lời khen cũ / trạng thái xác minh. Mỗi ý trỏ về `message_id + timestamp + người viết + câu trích`. Không có nguồn thì hiện **CHƯA XÁC MINH**.
2. **P0 – Cắt thời gian wording.** GV vẫn xem video và chẩn đoán. AI biến chẩn đoán thành các bong bóng chat theo persona Thầy Minh, qua Pre-send Guard. GV duyệt rồi **copy vào ô soạn** (không tự gửi).
3. **P1 – Case khó, Tâm sự, Hybrid.** Có Emotion Decision Layer, ma trận Hybrid, đề xuất chuyển Senior hoặc quản lý.
4. **P2 – Behavior QAQC.** Gắn cờ nghi vấn xử lý danh sách sai thứ tự *từ dưới lên trên*. Chỉ gắn khi có snapshot thứ tự hợp lệ. Không tự xử phạt.

**Hai việc khác nhau, không được lẫn:**

- **Lướt lên đọc lịch sử *trong một hội thoại*:** đây là việc Copilot muốn GV **bỏ được**. GV không scroll **không phải** là vi phạm.
- **Xử lý *danh sách hội thoại* từ dưới lên trên:** đây là quy tắc Nội quy về **thứ tự chọn case**. Behavior QAQC (M5) chỉ đo việc này.

**Nguyên tắc vận hành:** AI đọc bối cảnh → GV chẩn đoán và quyết định → AI diễn đạt và rà soát → GV duyệt → hệ thống lưu bằng chứng.

## 2. Ràng buộc môi trường hiện tại

| Ràng buộc | Hệ quả |
|---|---|
| Chỉ có **page Pancake thật** | Adapter chỉ đọc. Không có nút gửi. Fixture đều là dữ liệu giả lập. Không log nội dung tin thật. |
| Máy chưa có Node.js, Docker, Postgres | Phải cài Node trước khi dựng code (cần ông duyệt). Postgres giai đoạn đầu có thể dùng bản embedded hoặc cloud (xem DL-005). |
| PDF nguồn chưa có trong folder | `source_documents_not_attached=true` cho đến khi ông bỏ PDF vào `docs/official-sources/`. |
| UI: panel mỏng **dưới ô Note** bên phải | Phải có ảnh Pancake lúc tắt panel để đo kích thước. Phải khảo sát DOM (spike #16). |

## 3. Kiến trúc (MS §11.4, DOM §23, đã thu gọn cho MVP)

```
copilot/                         (pnpm monorepo, TypeScript)
  apps/
    extension/                   Chrome MV3: content script gắn panel mỏng dưới Note
    api/                         Backend: Pancake adapter, context, generate, guard
  packages/
    domain/                      Enum, kiểu dữ liệu và policy registry (T1–T8, 7 tác vụ, Hybrid)
    pancake-client/              Client chỉ đọc, có rate limit 5 req/s/page, che token khi log
  db/migrations/                 Postgres: event store + facts có provenance
  tests/fixtures/                Dữ liệu giả lập, không bao giờ là dữ liệu thật
docs/
  official-sources/              PDF gốc (ông bỏ vào)
  registry/                      SOURCE_REGISTRY.yaml, POLICY_REGISTRY.yaml
  m0/                            Báo cáo spike
  ui-reference/                  Ảnh tham chiếu giao diện
```

Ba engine tách riêng (MS §00.4): **nghiệp vụ/QAQC** (rules trong `packages/domain`), **persona/wording** (prompt có version), **evidence/memory** (facts + provenance).

## 4. Milestones (MS §16) và trạng thái

| M | Nội dung | Trạng thái | Phụ thuộc |
|---|---|---|---|
| **M0** | Feasibility spike, skeleton, adapter chỉ đọc, schema, fixture | **Đang làm**: xong spike tài liệu và registry | Node.js, `page_access_token` trong `.env` |
| **M0.5** | **Founder Corpus Miner** (DL-012, DL-013): (a) đếm metadata tin của tài khoản Thầy Minh theo tháng/page để đo độ phủ; (b) nếu đủ thì trích phiên + bối cảnh, ẩn danh, gắn nhãn, phân loại tác vụ, xếp hạng ứng viên cho quản lý duyệt | Chưa | M0 adapter chỉ đọc, token Page lớn + Page nhỏ, chính sách LLM (DL-006) cho bước (b) |
| M1 | AI Context: chuẩn hoá tin, tách phiên, facts có provenance, Context Card | Chưa | M0 + khảo sát DOM |
| M2 | Form chẩn đoán → TeachingPlan → Persona Realizer → Guard → copy vào ô soạn | Chưa | M1, chọn LLM provider (DL-006) |
| M3 | Gold Ref Console, 7 collection **rỗng** | Chưa | Có thể song song M2 |
| M4 | Case khó & Hybrid | Chưa | M2 |
| M5 | Behavior QAQC bottom-to-top | Chưa | Snapshot DOM đáng tin (OPEN-09) |
| M6 | Production hardening, gửi có phân quyền | Chưa | Quyết định OPEN-12 |

## 5. Việc tiếp theo cụ thể

1. [ ] Ông duyệt cài Node.js LTS. Sau đó dựng skeleton monorepo và chạy test.
2. [ ] Ông gửi ảnh Pancake lúc **tắt** extension (thấy rõ ô Note). Tôi làm mockup panel mỏng để ông duyệt.
3. [ ] Ông tạo `page_access_token` rồi tự dán vào `copilot/.env`. Tôi chạy một lệnh đọc thử chỉ lấy metadata.
4. [ ] Ông bỏ PDF vào `docs/official-sources/`. Tôi cập nhật SOURCE_REGISTRY (hash, hiệu lực) và đối chiếu lại POLICY_REGISTRY.
5. [ ] Chọn LLM provider và nơi host backend (DL-005, DL-006).

## 6. Định nghĩa hoàn thành cho mỗi milestone (MS §16)

Có test chạy được kèm kết quả · README + `.env.example` không chứa secret · migrations + fixture giả lập · log đủ để tái hiện lỗi · demo hoặc ảnh chụp · báo cáo **đã làm / chưa làm / blocker / đã xác minh / chưa xác minh** · mọi thay đổi luật đều ghi vào Decision Log.
