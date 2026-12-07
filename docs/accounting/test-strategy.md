# Kiểm thử tài chính
- Baseline npm ci, npm test, npm run build và Playwright; test migration/account nếu thay đổi máy chủ. Chỉ báo PASS sau khi chạy.
- Golden tự tính và được rà nghiệp vụ, lưu bộ số liệu tổng hợp, căn cứ điều/khoản/mẫu/phiên bản. Bao gồm thương mại/dịch vụ/sản xuất, SME/siêu nhỏ theo các nhánh thuế, lãi/lỗ, không phát sinh, kỳ so sánh, số dư hai bên, chuyển chế độ, tỷ giá, hoàn nhập và hồi tố.
- Bắt lỗi cố ý: ô tiền lớn, cached formula thiếu, sai kỳ, thiếu chứng từ, trùng dòng/nguồn, số dấu, tổng không khớp, khoản không áp dụng khác với thiếu. Khi chỉ có BCTC, kiểm tra số học không chứng minh sổ đúng.
- Thuộc tính: cùng dữ liệu cho cùng kết quả; đổi thứ tự dòng nguồn không đổi tổng; dữ liệu thiếu không thành 0; số lớn vượt Number tính chính xác; thay dữ liệu/rule làm mất xác nhận.
- Kiểm tra Excel nhập/xuất, PDF text + visual (dữ liệu qua trang, in tiếng Việt), HTKK round-trip thật theo ma trận. So cả ba từ cùng snapshot, không so ba engine tính khác nhau.
- Bảo mật/memory: giới hạn trước và trong xử lý ZIP, XXE/entity, formula injection, retry/cancel, timeout, chuyển worker, chặn rò rỉ qua request/log, chỉ test payload tổng hợp.

## Cảnh báo phân tích biến động kỳ
Không dùng dung sai cho kiểm số học. Phân tích biến động B02 là tùy chọn: khi số hai năm có thể so sánh, số trước dương và số hiện tại không âm, cảnh báo nếu |hiện tại − trước| × 100 ≥ trước × ngưỡng do người dùng chọn. So ngưỡng bằng BigInt, chỉ phần hiển thị tỷ lệ rút đến 1 chữ số thập phân. Không tạo tỷ lệ cho số kỳ trước bằng 0, âm hoặc bị thiếu. Cảnh báo chỉ yêu cầu giải trình, không suy gian lận, không tự sửa dữ liệu hoặc đánh dấu vi phạm pháp luật.
