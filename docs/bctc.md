# BCTC TT99, TT133, TT58

Phạm vi: BCTC riêng năm, doanh nghiệp đáp ứng giả định hoạt động liên tục, VND. TT99 giữ B01/B02/B03 trực tiếp và B09. TT133 hỗ trợ B01a hoặc B01b, B02, B09; B03 trực tiếp tùy chọn. Bộ TT133 gửi cơ quan thuế yêu cầu F01 và tên tài khoản từ sổ nguồn. TT58 dùng B01/B02, nhập tổng hợp từ sổ chi tiết có căn cứ; không suy diễn tự động hệ thống tài khoản TT99 thành TT58.

## Nguồn đối chiếu

- TT99/2025/TT-BTC, Phụ lục IV: https://congbao.chinhphu.vn/van-ban/thong-tu-so-99-2025-tt-btc-46529/59652.htm
- TT133/2016/TT-BTC, phụ lục BCTC, Công báo 1105+1106 (B09, F01): https://congbao.chinhphu.vn/van-ban/thong-tu-so-133-2016-tt-btc-21048.htm
- TT58/2026/TT-BTC, Điều 10–12, Công báo 323 trang 106–113: https://congbao.chinhphu.vn/van-ban/thong-tu-so-58-2026-tt-btc-469663.htm

TT58 áp dụng năm tài chính bắt đầu từ 01/07/2026, không áp dụng năm bắt đầu 01/01/2026. Phương pháp thuế theo doanh thu hiển thị phạm vi lập tự nguyện theo Điều 10; không tự tính nghĩa vụ thuế.

## Dữ liệu và kiểm tra

- BigInt cố định 6 chữ số thập phân, không tự điền số thiếu hoặc cân đối bằng bút toán giả.
- Kiểm tra cân Nợ/Có, diễn biến số dư, sổ nhật ký với phát sinh, công nợ với TK131, tài sản/nguồn vốn, dòng tiền với tiền trên B01, dấu chỉ tiêu, chi phí lãi vay TT133 nằm trong chi phí tài chính.
- Quyết định phân loại gắn với thông tư và mẫu B01. Đổi chế độ/mẫu cần xác nhận: giữ sổ gốc, xóa phân loại, chỉ tiêu bổ sung và thuyết minh cũ. Không chuyển ngầm cùng mã số sang nghĩa khác.
- Hồ sơ JSON v3 giữ chế độ và tùy chọn; v1/v2 tiếp tục hiểu là TT99. Mẫu Excel mới ghi chế độ; từ chối mẫu khác chế độ/mẫu B01.
- F01 giữ tên và số gốc, tổng cả sáu cột. Excel giữ số vượt 15 chữ số dưới dạng chuỗi. Bản nháp kèm lỗi và nguồn; bản chính thức bị chặn khi còn vấn đề.

## Thao tác trên giao diện

- B09 dùng tab số La Mã: TT99 có I–V, VII–X; TT133 có I–VIII. Mỗi tab hiển thị tên ngắn và trạng thái; thanh tiến độ chỉ đếm mục đã được người lập xác nhận rà soát.
- Đổi tab giữ diễn giải và xác nhận đã nhập; quay từ B01/B02/B03 về B09 giữ mục đang soạn. Phím mũi tên trái/phải chuyển mục, Home/End đến mục đầu/cuối; có nút Mục trước/Mục tiếp theo.
- Trên desktop, ô diễn giải và hướng dẫn đặt cạnh nhau. Bảng số liệu đối chiếu có thể mở riêng; chỉ nội dung diễn giải được đưa vào phần nhập của thuyết minh.
- Trên điện thoại, các tab xếp thành lưới; nút Thiết lập & nhập sổ mở thông tin doanh nghiệp và dữ liệu nguồn. Hướng dẫn chi tiết/ví dụ có thể mở ngay trong mục đang nhập.

## Giới hạn nghiệm thu

Kiểm thử tự động dùng dữ liệu tổng hợp, không thay thế nghiệm thu với bộ sổ thực tế đã được kế toán duyệt. B09 yêu cầu người lập bổ sung bảng chi tiết và rà soát, không tự chứng nhận tuân thủ từ một ô diễn giải. Giao dịch phức tạp, thanh lý tài sản, kỳ hạn và khoản hạn chế sử dụng cần chứng từ/duyệt. Chưa có nhập trực tiếp toàn bộ mẫu sổ S1–S7 TT58, BCTC hợp nhất, báo cáo không hoạt động liên tục, PDF độc lập hoặc XML HTKK.
