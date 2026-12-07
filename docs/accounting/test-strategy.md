# Kiểm thử tài chính
- Baseline npm ci, npm test, npm run build và Playwright; test migration/account nếu thay đổi máy chủ. Chỉ báo PASS sau khi chạy.
- Golden tự tính và được rà nghiệp vụ, lưu bộ số liệu tổng hợp, căn cứ điều/khoản/mẫu/phiên bản. Bao gồm thương mại/dịch vụ/sản xuất, SME/siêu nhỏ theo các nhánh thuế, lãi/lỗ, không phát sinh, kỳ so sánh, số dư hai bên, chuyển chế độ, tỷ giá, hoàn nhập và hồi tố.
- Bắt lỗi cố ý: ô tiền lớn, cached formula thiếu, sai kỳ, thiếu chứng từ, trùng dòng/nguồn, số dấu, tổng không khớp, khoản không áp dụng khác với thiếu. Khi chỉ có BCTC, kiểm tra số học không chứng minh sổ đúng.
- Thuộc tính: cùng dữ liệu cho cùng kết quả; đổi thứ tự dòng nguồn không đổi tổng; dữ liệu thiếu không thành 0; số lớn vượt Number tính chính xác; thay dữ liệu/rule làm mất xác nhận.
- Kiểm tra Excel nhập/xuất, PDF text + visual (dữ liệu qua trang, in tiếng Việt), HTKK round-trip thật theo ma trận. So cả ba từ cùng snapshot, không so ba engine tính khác nhau.
- Bảo mật/memory: giới hạn trước và trong xử lý ZIP, XXE/entity, formula injection, retry/cancel, timeout, chuyển worker, chặn rò rỉ qua request/log, chỉ test payload tổng hợp.

## Cảnh báo phân tích biến động kỳ
Không dùng dung sai cho kiểm số học. Phân tích biến động B02 là tùy chọn: khi số hai năm có thể so sánh, số trước dương và số hiện tại không âm, cảnh báo nếu |hiện tại − trước| × 100 ≥ trước × ngưỡng do người dùng chọn. So ngưỡng bằng BigInt, chỉ phần hiển thị tỷ lệ rút đến 1 chữ số thập phân. Không tạo tỷ lệ cho số kỳ trước bằng 0, âm hoặc bị thiếu. Cảnh báo chỉ yêu cầu giải trình, không suy gian lận, không tự sửa dữ liệu hoặc đánh dấu vi phạm pháp luật.

### B09 định lượng và diễn giải (TT99/TT133)
- Fixture tổng hợp độc lập: sai lệch 1 đồng, trị số phân số, tách số dư theo kỳ hạn, dự phòng mang dấu ngược, thuế GTGT được khấu trừ không nằm trong tài sản khác, không cộng gốc thuê tài chính vào gốc vay, cổ phiếu ưu đãi là nợ không mặc định bằng 0. Mục biến động không được dùng số phát sinh của kỳ so sánh.
- B09 local: mục bắt buộc bị thiếu/ghi không áp dụng, có nội dung nhưng thiếu căn cứ, có đủ nội dung và nguồn chỉ ở trạng thái cần rà soát. Dữ liệu bắt đầu bằng dấu bằng phải vẫn là chuỗi nguyên văn trong XLSX, không thành công thức. Sửa nội dung làm bất hiệu lực bản nháp đã kiểm.
- Đối chiếu bản in: tiếng Việt dạng text, trắng đen rõ, dòng số liệu và nguồn cùng snapshot; kiểm prefix bản nháp và nội dung/căn cứ bằng trích text PDF. Bản in tóm tắt các chỉ tiêu thiếu theo biểu mẫu; bản Excel giữ danh sách chi tiết.
- Chưa có golden dataset B09 được kế toán rà soát cũng như dữ liệu XLSX xuất trực tiếp từ MISA/FAST để nghiệm thu các bố cục riêng. Fixture tổng hợp không thay cho hai điều kiện đó.
