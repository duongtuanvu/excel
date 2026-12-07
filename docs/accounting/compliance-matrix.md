# Ma trận tuân thủ (chưa nghiệm thu)
| Hạng mục | TT99 | TT133 | TT58 |
|---|---|---|---|
| Đối tượng | Doanh nghiệp trong phạm vi Điều 1–2; lựa chọn với đơn vị đủ điều kiện theo Điều 31.3 | DNNVV gồm siêu nhỏ đủ điều kiện Điều 2, loại trừ DNNN, >50% vốn nhà nước, công ty đại chúng, HTX và chế độ đặc thù theo phạm vi tương ứng | Doanh nghiệp siêu nhỏ theo Điều 2, tiêu chí hiện tra theo pháp luật hỗ trợ DNNVV. Không suy ra quy mô từ doanh thu một mình |
| Kỳ | Từ ngày bắt đầu 01/01/2026, Điều 31.1 | Hiệu lực từ 01/01/2017, kiểm tra riêng các quy định sửa đổi từ 01/07/2025 | Từ ngày bắt đầu 01/07/2026, Điều 12.1; chuyển số dư theo Điều 11, không tự đổi TT132 |
| Báo cáo năm trong phạm vi | B01-DN, B02-DN, B03-DN, B09-DN (Điều 17 và PL IV) | Điều 71: đối chiếu biến thể B01a/B01b, B02, B09; B03 khuyến khích; F01 khi gửi thuế theo trường hợp, B01/B02/B09-DNSN là nhánh riêng không nhầm với các mẫu TT58 | Điều 10.1a, 10.2: TNDN trên thu nhập tính thuế lập B01-DNSN và B02-DNSN; xem ngoại lệ luật khác. Điều 10.1b: TNDN theo % doanh thu không bắt buộc lập để nộp; nếu chọn Điều 6/8 cho quản trị thì vẫn lập để lưu nội bộ, trừ yêu cầu luật khác |
| Tài khoản / sổ | Phụ lục II và IV; kiểm từng quy tắc theo bản chất, số dư và kỳ hạn | Điều 10 đọc cùng Điều 3 TT46, Phụ lục 1–4; không sao chép mapping TT99 | Điều 5: S1; Điều 6: S2a/b/c/d; Điều 7: S3a/b; Điều 8: S2b/c/d + S3b; Điều 9 bổ sung sổ liên quan. Không ép có bảng tài khoản số dư |
| So sánh, dấu | B01 số cuối/đầu năm; B02/B03 năm nay/trước; kiểm theo từng chỉ tiêu PL IV. Thay chế độ: Điều 29–31 | Kiểm trực tiếp biểu mẫu và hướng dẫn Điều 71, không dùng cách trình bày TT99 | Điều 10.2.2: B01 cuối/đầu năm; B02 năm nay/trước; B01/420 và B02/03,20 có thể lỗ |
| Tiền tệ/làm tròn | Đối chiếu Điều 3–5, Luật Kế toán Điều 10 và mẫu; chưa xác minh policy cho mọi đơn vị trình bày | Chưa xác minh đầy đủ | Mẫu Điều 10 có trường đơn vị tính; chưa xác minh toàn bộ tình huống |
| Trạng thái phát hành mới | Chưa nghiệm thu lại toàn bộ B01–B09 | UNVERIFIED | Chỉ đưa công thức có căn cứ vào engine, chưa mở xuất chính thức |
| HTKK | UNVERIFIED | UNVERIFIED | UNVERIFIED |

Loại khỏi cam kết phát hành: hợp nhất, không liên tục, ngành đặc thù, kỳ đặc biệt, hộ/cá nhân. Thiếu dữ kiện phải hiện NOT_VERIFIABLE hoặc REVIEW_REQUIRED, không quy ra PASS.

## Checklist phát hành thực tế của engine dùng chung
| Hạng mục có thể chạy trong nhánh feature | Đã hỗ trợ | Không được suy ra |
|---|---|---|
| Lập bản nháp năm riêng | TT99 B01/B02/B03 trực tiếp hoặc gián tiếp; TT133 hai B01, B02, B03 hai phương pháp tùy chọn, F01; TT58 B01/B02 từ nguồn đã phân loại. B09 TT99/TT133 chỉ các bảng đã ghi trong indicator-mapping.md. | Không phải bộ thuyết minh đầy đủ; không suy ra doanh nghiệp đủ điều kiện áp dụng hay các số đã khớp sổ gốc. |
| Kiểm tra độc lập | TSV/XLSX nội bộ KySheet, số học, liên biểu có căn cứ, B01 hai kỳ liền kề cùng chế độ, cảnh báo biến động tùy chọn. | Không tự đọc mọi file gốc MISA/FAST, không kết luận gian lận hoặc đạt kiểm toán; bộ lặp số liệu năm trước khác thông tư chưa có adapter. |
| Xuất hiện tại | Excel bản nháp, PDF qua bản in văn bản cùng snapshot, Excel kết quả kiểm tra nội bộ. Luồng TT99 nhập sổ giữ bản in Excel bốn biểu nhưng cả tên tệp và biểu đều ghi BẢN NHÁP. | Chưa duyệt bố cục/dấu/làm tròn mọi mẫu; không nộp hồ sơ hoặc phát hành XML. |
| Nghiệm thu | Golden tổng hợp tính độc lập, negative, tests Chromium/WebKit với commit được ghi trong progress.md. | Chưa thay cho chuyên viên kế toán rà soát đủ chỉ tiêu/ngoại lệ và kiểm thực tế HTKK riêng từng chế độ. |
