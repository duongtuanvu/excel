# Tiến độ Financial Reporting Engine
## Phase 0: kiểm kê và audit ban đầu (đang mở)
- Nền GitHub main: e627b0473d36770cf4616622ade3b520bd453ee6; không thấy PR mở. Windows D:/Projects/excel trên feature/accounting-mapping-tt99, 6111bdd, working tree sạch; không sửa máy Windows. Cloud clone tạo nhánh feature/financial-reporting-engine.
- Baseline: npm ci PASS từ lockfile mới, npm test 100/100 PASS, tsc/Vite build PASS (cảnh báo chunk lớn). Workflow hiện tại có bước tự fast-forward main theo marker release; không dùng marker và không merge/deploy.
- Pháp lý: hồ sơ TT99/TT133/TT58, TT46, HTKK; đọc khoản hiệu lực TT99, toàn bộ biểu mẫu và hướng dẫn TT58 tại văn bản Công báo, dựng ma trận. Chưa ký duyệt toàn bộ phụ lục TT99 và TT133, chuyển tiếp, đơn vị/dấu và làm tròn.
- Source tái sử dụng: fixed-point BigInt scale 6, nhập workbook/MISA với kiểm tra cached formula và tham chiếu dòng, mapping có duyệt, hồ sơ local, Excel literal giữ số >15 chữ số, bảng đối chiếu và quy trình draft/final.
- Lỗ hổng nghiệp vụ: TT99 thiếu B03 gián tiếp, B09 mới có dàn mục và vài bảng, thiếu kiểm tra liên biểu/sổ độc lập, quy tắc chưa có tham chiếu theo từng chỉ tiêu, có thể tái dùng quyết định nhóm khi đổi kỳ. Chưa có snapshot kiểm tra không đổi, người ký chưa chặn đủ; không coi nút final hiện hữu là chứng nhận tuân thủ.
- Lỗ hổng kỹ thuật: đọc ZIP bằng SheetJS trước khi giới hạn giải nén, TT99 nhập/tính trực tiếp luồng UI; không có validator BCTC riêng, PDF hoặc HTKK. Kiểm kê quyền riêng tư chưa phải security sign-off.
- File: 6 tài liệu trong docs/accounting/, lockfile và cấu hình CI dùng npm ci.
- HTKK: chưa có cặp XML mẫu chuẩn và kết quả round-trip, export XML chính thức bị khóa. Không dùng dữ liệu/tài khoản thật.
- Tiếp theo: làm phần độc lập đã có căn cứ (registry, BigInt/snapshot/validator, TT58 Điều 10); tiếp tục xác minh TT99/TT133 thay vì giả lập công thức. SHA chuẩn nhìn tại lịch sử nhánh; chưa phát hành.
