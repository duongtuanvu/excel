# Mapping và kiểm kê chỉ tiêu
TT58 có mã trùng với thông tư khác nhưng khác nghĩa (ví dụ B01/110 chỉ tiền mặt và tiền gửi không kỳ hạn). Không dùng chung khóa chỉ theo mã chỉ tiêu.

| Mẫu/mã TT58 | Nguồn hoặc công thức | Căn cứ |
|---|---|---|
| B01/110 | S2d: tiền mặt và tiền gửi không kỳ hạn | Điều 10.2.2.1.b1, Công báo tr.108 |
| B01/120 | Sổ chi tiết công nợ và sổ liên quan, gồm thuế GTGT được khấu trừ | Như trên |
| B01/130 | Sổ chi tiết hàng tồn kho | Như trên |
| B01/140 | Sổ TSCĐ: nguyên giá trừ hao mòn lũy kế | Như trên |
| B01/150 | Tài sản khác, không lặp 110–140 | Như trên |
| B01/200 | 110+120+130+140+150 | Như trên |
| B01/300,310,320 | 300=310+320; công nợ phải trả và nghĩa vụ thuế còn phải nộp từ các sổ tương ứng | Điều 10.2.2.1.b2, tr.108–109 |
| B01/400,410,420,430 | 400=410+420+430; vốn góp, lợi nhuận chưa phân phối, các quỹ từ sổ vốn | Điều 10.2.2.1.b3, tr.109 |
| B01/500 | 300+400; phải bằng 200 | Điều 10.2.2.1.b3, tr.110 |
| B02/01,02 | Doanh thu/thu nhập ròng sau giảm trừ; chi phí từ sổ doanh thu, chi phí | Điều 10.2.2.2.b1–b2, tr.110–111 |
| B02/03,10,20 | 03=01−02; 10=chi phí thuế TNDN theo sổ; 20=03−10 | Điều 10.2.2.2.b3–b5, tr.111 |

TT99: kiểm kê tại src/tt99-forms.ts, tt99-mapping.ts, tt99-engine.ts, tt99-notes.ts, tt99-note-outline.ts. Các map từ mã tài khoản hiện có là đầu vào audit chứ không là bằng chứng pháp lý. B03 chỉ trực tiếp. B09 có dàn mục và một số bảng lấy từ chỉ tiêu/công nợ nhưng không đủ mọi bảng chi tiết. Chưa ký duyệt từng mã với PL IV.
TT133: lập danh mục riêng từ Điều 71 và phụ lục; xác minh mẫu B01a/B01b và nghĩa vụ F01 trước khi thêm công thức. Chưa có mapping dùng được.
