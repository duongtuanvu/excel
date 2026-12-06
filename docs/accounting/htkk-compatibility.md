# HTKK: khóa phát hành khi chưa có round-trip
Ngày kiểm kê 06/12/2026: [danh sách chính thức của Cục Thuế](https://web.gdt.gov.vn/wps/portal/home/hotrokekhai) hiển thị bản 5.8.6 (29/11/2026) là mới nhất tìm được. Thông báo 5.7.5 có cập nhật nhóm BCTC gồm TT58/TT99; thông báo không phải XSD, không chứng minh bộ báo cáo cụ thể tương thích. Kỳ bắt đầu, mã mẫu, cấu hình XML và version HTKK là các khóa độc lập.

| Bộ mẫu | XML chuẩn do HTKK xuất | XSD chính thức | Import + kiểm tra + xuất lại | Được phát hành |
|---|---|---|---|---|
| TT99 | Chưa thu được | Chưa xác minh | UNVERIFIED | Không |
| TT133 B01a / B01b và biến thể | Chưa thu được | Chưa xác minh | UNVERIFIED | Không |
| TT58 | Chưa thu được | Chưa xác minh | UNVERIFIED | Không |

Cần máy Windows với HTKK chính thức, bộ dữ liệu tổng hợp hợp lệ, lưu file gốc trong môi trường kiểm thử. Từng template/kỳ: HTKK tạo XML gốc → đối chiếu namespace, phiên bản, mã tờ khai, schema và chỉ tiêu → KySheet sinh → HTKK nhập, kiểm tra, xuất lại → so số tiền, metadata, kỳ và các node bắt buộc. Không dùng hồ sơ thật, không ký, không gửi thuế. Không coi parser chấp nhận là PASS.
