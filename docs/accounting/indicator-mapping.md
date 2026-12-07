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

### B02-DNN (TT133) mặc định
Căn cứ Công báo 1103+1104, mục 2.3.3 (tr.35–38), kiểm cả năm nay và năm trước.
| Mã | Công thức / căn cứ đầu vào |
|---|---|
| 01, 02 | Có 511 trừ phần thuế gián thu; giảm trừ theo Nợ 511 đối ứng 111, 112, 131, không gộp thuế gián thu |
| 10, 11, 20 | 10=01−02; 11 từ Có 632 đối ứng Nợ 911; 20=10−11 |
| 21, 22, 23, 24 | Doanh thu tài chính 515; chi phí tài chính 635; lãi vay là phần chi tiết 635; quản lý kinh doanh 642 |
| 30 | 20+21−22−24; không trừ 23 lần thứ hai |
| 31, 32, 40 | 711, 811 (xử lý riêng chênh lệch thanh lý TSCĐ); 40=31−32 |
| 50, 51, 60 | 50=30+40; thuế 821 theo chiều kết chuyển (đảo chiều ghi âm); 60=50−51. Không áp mã 52 của TT99 |

Ma trận có cả nguồn để kiểm tra; không tự map tài khoản người dùng vào TT133 khi chưa có sổ chi tiết. B09, F01 và các biến thể ngoài phạm vi chưa triển khai.

### B01a-DNN (TT133) hoạt động liên tục, mẫu mặc định
Nguồn: Công báo 1103+1104, mục 2.2.1, tr.13–20. Definition tại src/accounting/tt133.ts giữ mã, nhóm nguồn và căn cứ từng dòng. Kiểm tổng 120/130/140/150/160/180/200/300/400/500, so 200=500; kiểm dấu các khoản dự phòng, hao mòn và cổ phiếu quỹ theo mẫu. Không tự bù chênh lệch, không thay số đầu kỳ. Không áp dụng cho doanh nghiệp không đáp ứng giả định hoạt động liên tục.

### B01b-DNN (TT133) hoạt động liên tục, mẫu mặc định
Căn cứ [Công báo 1103+1104, Phụ lục 2 I.2, tr.85–87](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15524?format=pdf#page=84) và hướng dẫn mục 2.2.2. Thay B01a theo Điều 71.1.a, không cộng chung hai mẫu. `src/accounting/tt133-b01b.ts` lưu từng mã và trang.
- Mã 300 = 100 + 200; 600 = 400 + 500; đối chiếu 300 = 600 ở cả hai cột.
- Tách tổng tài sản và công nợ ngắn/dài hạn; các khoản dự phòng, hao mòn và cổ phiếu quỹ có dấu sao không được dương. Chưa kiểm tra cách in ngoặc trong tệp gốc vì TSV chỉ giữ giá trị.
- Chỉ đọc số đã lập theo mẫu TSV, không tự xác định kỳ hạn hay loại tài khoản. Ô trống vẫn là chưa đủ dữ liệu; việc mẫu gốc cho bỏ chỉ tiêu không có số liệu không biến ô trống thành số 0.

### B03-DNN (TT133), phương pháp trực tiếp
Căn cứ [Công báo 1103+1104, mục 2.4.4, tr.42–56](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15524?format=pdf#page=41) và Điều 71.1.b. Đây là mẫu khuyến khích, không biến việc thiếu B03 thành lỗi thiếu báo cáo bắt buộc.
- 20 = tổng 01–07; 30 = tổng 21–25; 40 = tổng 31–35; 50 = 20 + 30 + 40; 70 = 50 + 60 + 61. Các khoản chi được cộng theo dấu đã trình bày. 22 có thể âm nếu chi phí thực chi vượt tiền thu; 61 có thể lãi hoặc lỗ.
- Chỉ kiểm số đã chép của phương pháp trực tiếp. Không mặc định một mẫu B03 bất kỳ là trực tiếp. Chọn đúng phương pháp trước khi dùng mẫu TSV. Chưa đối chiếu 60/70 với hai cột mã 110 B01, chưa xác minh mẫu gián tiếp hoặc tự tổng hợp từ sổ.

#### Đối chiếu B01a/B01b với B03 trực tiếp
Mục 2.4.4.4, Công báo 1103+1104 tr.56: B03 mã 60 hiện tại đối chiếu B01 mã 110 đầu năm; B03 mã 70 hiện tại đối chiếu B01 mã 110 cuối năm. Chỉ bật khi người dùng xác nhận cùng doanh nghiệp/kỳ/đơn vị. Không đối chiếu B03 năm trước với B01 kỳ hiện tại và không tự quy đổi đơn vị hoặc thay số nguồn. Thiếu số một vế là NOT_VERIFIABLE, không phải PASS.

### TT99: kiểm độc lập B01-DN và B03-DN
- B01-DN: đối chiếu 126 mã với mẫu hoạt động liên tục (Công báo 1577+1578 tr.32–39); các tổng đối chiếu phần hướng dẫn mục 2, Công báo 1579+1580. Dùng chung định nghĩa biểu đã rà với luồng lập TT99, không dùng chung kết quả tính hoặc mapping sổ. Kiểm 280=440, chỉ tiêu điều chỉnh giảm và tách 411a/411b khi chọn công ty cổ phần. Không áp dụng cho B01-DNKLT.
- B03-DN: hai phương pháp chọn riêng. Mẫu Công báo 1577+1578 tr.47–52, công thức mục 4 Công báo 1581+1582. Trực tiếp: 20 tổng 01–07; gián tiếp: 08 tổng 01–07 và 20 tổng 08–17. Cả hai: 30 tổng 21–27; 40 tổng 31–36; 50 = 20+30+40; 70 = 50+60+61. Không dùng cấu trúc TT133. Chưa đối chiếu với sổ hoặc ghép bộ BCTC.

### TT133 B03-DNN gián tiếp và F01-DNN
- [Mẫu B03-DNN gián tiếp, Công báo 1105+1106 tr.8](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=7). Theo công thức ghi rõ trong mục 2.4.4.1.2 (Công báo 1103+1104 tr.45–51), 02 = tổng 03–08, 09 = tổng 10–18, 20 = 01+02+09. Không tự đổi công thức do tên hàng 09 dễ gây nhầm; chưa đối chiếu khác biệt giao diện HTKK. Mã 01 lấy B02 mã 50 cùng kỳ. Các luồng còn lại theo mẫu chung B03-DNN.
- [Phụ lục 2 III, F01-DNN, Công báo 1105+1106 tr.32](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=31). Sáu cột là đầu kỳ/phát sinh/cuối kỳ theo Nợ/Có. Đối chiếu số thuần mỗi tài khoản; không ép một tài khoản không thể có đồng thời số dư hai bên trong dữ liệu chi tiết. So tổng Nợ/Có trên tập tài khoản kép đầy đủ và không trùng. Cờ cộng chỉ là metadata TSV KySheet, không phải cột mẫu pháp lý.

### TT58: đối chiếu chi tiết sổ tiền và TSCĐ
- Công báo 323 tr.108, Điều 10.2.2.1.b1: 110 chỉ cộng tiền mặt và tiền gửi không kỳ hạn; không đưa tiền gửi có kỳ hạn vào 110 (xem 150). 140 cộng nguyên giá trừ hao mòn lũy kế theo từng tài sản.
- Mẫu chuẩn hóa KySheet là chứng cứ do người dùng chép/phân loại, không phải mẫu pháp lý hoặc parser của phần mềm kế toán. Khóa theo kỳ, nhóm và mã dòng; cần xác nhận cùng doanh nghiệp, kỳ, đơn vị và đủ phạm vi. Ô chưa có số không được quy 0; nhóm không có số dư cần khai 0 có căn cứ nếu đưa mã 110 vào.
- Khi lập: chỉ dùng chi tiết cho mã/kỳ chưa nhập tổng; có cả hai thì báo trùng, không tự ghép. Khi kiểm: so số chi tiết với số đã lập, không ghi đè. Mỗi tổng giữ căn cứ của từng dòng. Chưa đối chiếu các sổ còn lại hoặc tuyên bố đủ điều kiện nộp.

### TT99: đối chiếu đồng thời B01/B02/B03
- Phụ lục IV, Công báo 1581+1582 tr.34–35: B03 mã 60 (năm nay) = B01 mã 110 cột đầu năm; B03 mã 70 (năm nay) = B01 mã 110 cột cuối năm. Không ghép B03 năm trước với số đầu năm hiện tại.
- Mục 4.1, phương pháp gián tiếp, Công báo 1581+1582 tr.16: B03 mã 01 truy từ B02 mã 50 cùng kỳ. Không áp công thức này vào B03 trực tiếp.
- Cần khai mẫu B01 đúng loại hình và B03 đúng phương pháp, xác nhận các báo cáo cùng doanh nghiệp/kỳ/đơn vị. Chưa đối chiếu sổ, B09, số liệu quá khứ hoặc tính lãi trên cổ phiếu của công ty cổ phần.

Điểm tiếp tục TT133 B09: [Công báo 1105+1106 tr.26](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=17) trình bày thuyết minh thu nhập khác, chi phí khác, chi phí thuế hiện hành và nội dung tiền bị hạn chế. Cần đối chiếu tiếp các trang trước, phân biệt khoản mục không áp dụng với chưa xác minh và không dùng văn bản chung thay số liệu thuyết minh.

### TT133 B09-DNN (trích VI.7–VI.9)
- [Phụ lục 2 B09-DNN, Công báo 1105+1106 tr.18](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=17): VI.7 cộng 5 dòng thu nhập khác; VI.8 cộng 4 dòng chi phí khác; VI.9 cộng chi phí thuế TNDN năm nay và điều chỉnh chi phí các năm trước vào năm hiện hành, giữ dấu điều chỉnh. Hai cột tính độc lập. Mã VI7.*, VI8.*, VI9.* chỉ là mã nhập nội bộ, không phải mã HTKK.
- [Công báo 1103+1104 tr.38, B02-DNN 51](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15524?format=pdf#page=37): đối chiếu tổng VI.9 với B02.51, không triệt dấu và không dùng cột năm nay cho năm trước. Trong kiểm độc lập phải xác nhận cùng đơn vị, kỳ và doanh nghiệp. Không tự đồng nhất các mục thu nhập/chi phí khác với B02 nếu chưa kiểm tra trình bày thuần và phạm vi.
- Chỉ hỗ trợ số liệu đã bóc tách có căn cứ, không tự tính thuế, không chuyển thiếu thành 0. Excel và PDF dùng cùng snapshot ghi rõ trích mục chưa đầy đủ. Chưa kiểm tra các mục B09 còn lại hoặc đối chiếu trực tiếp đến sổ gốc.

### Lập F01-DNN từ Sổ Cái TT133
- [Điều 83.2, Công báo 1103+1104 tr.69–70](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15524?format=pdf#page=69): số dư đầu năm lấy từ Sổ Cái hoặc F01 năm trước; số phát sinh lũy kế cả năm lấy từ Sổ Cái; số dư cuối năm có thể lấy từ Sổ Cái. KySheet nhận sáu cột đã đối chiếu này, không tự tách số dư hai bên từ số ròng. Bảo toàn số nguồn, bao gồm cả ô thiếu và số lớn.
- Trình bày tài khoản cấp 1 và dòng cấp 2 cần phân tích theo [mẫu Phụ lục 2 tr.32](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=31). Chỉ cộng các dòng người dùng chọn và xác nhận không bao gồm cả tổng lẫn chi tiết; không suy diễn quan hệ cha con từ mã tài khoản. Kiểm tra 3 cặp tổng Nợ/Có và biến động ròng theo dòng, riêng với phép đối chiếu sổ gốc (chưa tự động thực hiện).
- Bản nháp F01 không chấp nhận dòng tổng nhập sẵn. Bản kiểm độc lập vẫn nhận dòng tổng đã công bố. Hai luồng xuất hiện riêng; bản nháp dùng cùng snapshot, không dùng để nộp.

### TT58: cầu nối sổ chi tiết B01 mở rộng
- 120: chọn các số dư phải thu theo từng đối tượng/loại trên S4a (cột số còn phải thu; sổ khác nếu có khoản phải thu liên quan). 310: các số dư phải trả trên S4a (cột số còn phải trả), không nhập lại khoản thuế trong nhóm này. Không bù trừ phải thu/phải trả. Căn cứ Điều 9.1.1, Công báo 323 tr.97–98 và Điều 10.2.2.1.b1–b2 tr.108–109.
- 130: cộng giá trị tồn cuối kỳ từ sổ chi tiết vật liệu, dụng cụ, sản phẩm, hàng hóa S2c; không tính lại giá xuất kho. Căn cứ Điều 10.2.2.1.b1 tr.108.
- 320: cộng phần còn phải nộp theo từng nghĩa vụ, từ sổ phù hợp phương pháp tính thuế; không lấy số đã nộp, số nộp thừa hoặc chi phí thuế trong kỳ. Căn cứ Điều 10.2.2.1.b2 tr.109.
- 410: cộng phần vốn thực góp từ mục 1 của S4d, không lấy toàn bộ vốn chủ hoặc vốn chỉ cam kết. Căn cứ Điều 9.1.4 và Điều 10.2.2.1.b3 tr.109.
- Cùng kỳ, một mã nguồn chỉ được dùng cho một dòng/cột đã chỉ định. Nhập TSV đã bóc tách và xác nhận phạm vi, chưa đọc workbook nguồn/mẫu phần mềm trực tiếp. Bảo toàn 110/140 và hai kỳ riêng biệt. [Văn bản Công báo TT58](https://congbao.chinhphu.vn/van-ban/thong-tu-so-58-2026-tt-btc-469663.htm).

### TT99 độc lập: trích B09-DN
- [V.1, Công báo 1577+1578 tr.56–57](https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652#page=55) cộng tiền mặt, tiền gửi không kỳ hạn, tiền đang chuyển và tương đương tiền không bị hạn chế; so với B01.110 theo đúng số cuối/đầu năm. B01 hướng dẫn tại Công báo 1579+1580 tr.57: các khoản bị hạn chế không nằm trong 110.
- [VII.11, Công báo 1577+1578 tr.91–92](https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=91) kiểm tổng chi phí thuế = hiện hành + hoãn lại; tổng thuế hoãn lại chi tiết dùng dấu gốc, ba nhóm thu nhập thuế hoãn lại mang dấu âm hoặc bằng 0. So đối chiếu lợi nhuận trước thuế/thuế hiện hành/thuế hoãn lại lần lượt với B02.50/.51/.52 theo cùng năm và cùng đơn vị (Công báo 1579+1580 tr.94–95). Không tính lại thuế và không áp công thức cố định cho bảng giải thích thuế có dòng tùy doanh nghiệp.
- Mã V1.*, VII11.* chỉ phục vụ nhập và dẫn nguồn KySheet. Không coi phần ngoài V.1 và phần số liệu đã liệt kê của VII.11 là đã kiểm tra.
- Phần B01 còn lại: 150 chỉ tài sản khác không đã trình bày tại 110–140; 420 số dư lợi nhuận sau thuế chưa phân phối (giữ dấu lỗ); 430 số dư các quỹ thuộc vốn chủ theo S4d. Điều 10.2.2.1.b1/b3, Công báo 323 tr.108–109.
- B02.01 = doanh thu và thu nhập trước giảm trừ trừ nhóm giảm trừ nhập theo trị số dương; hai nhóm phải có căn cứ độc lập, kể cả khi giảm trừ bằng 0. B02.02 lấy chi phí kỳ từ S2b, không trộn chi phí thuế TNDN. B02.10 lấy thuế TNDN của năm báo cáo trên sổ chi tiết doanh thu/chi phí, khác số dư nghĩa vụ ở B01.320. Điều 10.2.2.2.b1/b2/b4 tr.110–111. Không tự tính thuế suất hay khai thay doanh nghiệp.
- [B09-DNN hoạt động liên tục V.1, Công báo 1105+1106 tr.11](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=10): cộng tiền mặt, tiền gửi ngân hàng không kỳ hạn và tương đương tiền; đối chiếu với B01a hoặc B01b mã 110 theo cuối năm/đầu năm. Không tự xếp tiền gửi có kỳ hạn vào tương đương tiền. Cột VI.7–VI.9 vẫn dùng năm nay/năm trước.
- [TT133 B09 VI.1a, Công báo 1105+1106 tr.16](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=15): cộng doanh thu hàng hóa, thành phẩm, dịch vụ và doanh thu bán hàng/cung cấp dịch vụ khác; đối chiếu B02.01 cùng kỳ, cùng phạm vi thuế gián thu. Không cộng thêm phân tích theo bên liên quan hoặc doanh thu cho thuê nhận trước đã bao gồm trong tổng.
- [TT133 B09 VI.2–VI.4, Công báo 1105+1106 tr.17](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=16): đối chiếu giảm trừ doanh thu, giá vốn và doanh thu tài chính với B02.02, .11, .21. Khoản ghi giảm giá vốn VI.3 giữ dấu âm như biểu mẫu. Chưa bao phủ thuyết minh bên liên quan và các trường hợp chính sách đặc thù.
- TT99 B09 [V.7 tồn kho, Công báo 1577+1578 tr.63](https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=62): tám nhóm giá gốc và dự phòng, hai thời điểm. Dùng số dương rõ ràng cho trị số dự phòng nhập, không tự đảo số đã nhập âm. Đối chiếu giá gốc với B01.141, dự phòng sau quy ước dấu với B01.142, và giá trị thuần với B01.140. Công báo 1579+1580 tr.62–63 loại dở dang dài hạn và vật tư/phụ tùng dài hạn khỏi nhóm này. Chưa thuyết minh phần giải trình tồn kho.
- TT99 B09 [VII.1a tr.86](https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=85) và [VII.2 tr.87](https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=86): kiểm tổng doanh thu và giảm trừ với B02.01/.02; doanh thu dịch vụ xây dựng chỉ lấy phần phát sinh trong kỳ, dòng lũy kế không cộng lại. [VII.4 tr.88](https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=87) đối chiếu lãi/lỗ bán, thanh lý BĐSĐT (doanh thu − giá trị còn lại − chi phí thanh lý) với B02.21; không gộp với doanh thu hàng hóa. Không hỗ trợ nội dung giải trình bên liên quan hay các giao dịch bán căn hộ đặc thù ở lát cắt này.
- TT133 [B09 VI.5 tr.17](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=16) và [VI.6 tr.18](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=17) đối chiếu với [B02 mã 22/23/24, Công báo 1103+1104 tr.37](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15524?format=pdf#page=36). Tính chi phí tài chính và chi phí quản lý kinh doanh ròng từ chi tiết đã phân loại, trừ khoản ghi giảm một lần và đối riêng lãi vay đã tính vào chi phí. Trị số khoản ghi giảm trong TSV là số dương; không tự đảo dấu nhập liệu sai hay coi số chưa có là 0.
- TT133 B09 [V.3a/b, Công báo 1105+1106 tr.11](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=10) và [V.9a/b tr.14](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=13): đối chiếu tổng phải thu khách hàng, trả trước người bán, phải trả người bán và người mua trả trước. B01a lấy lần lượt .131/.132/.311/.312; B01b lấy .131+.211, .132+.212, .411+.421, .412+.422. Không cộng phần “Trong đó” lần hai, không bù trừ phải thu/phải trả, không tự xem nhóm kỳ hạn bị thiếu là 0.
- TT99 [B09 V.9–V.11, Công báo 1577+1578 tr.64–67](https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=63): nhận cột Tổng cộng của nguyên giá, hao mòn và giá trị còn lại tại đầu/cuối năm. So riêng hữu hình với B01.222/.223/.221, vô hình với .228/.229/.227, thuê tài chính với .225/.226/.224. Hao mòn nhập trị số dương ở B09; B01 trình bày số âm theo [Công báo 1579+1580 tr.67–69](https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59655?format=pdf#page=67). Không gộp BĐS đầu tư; chưa kiểm biến động trong năm, danh mục tài sản hay giải trình thế chấp/thanh lý.
- TT133 [B09 V.5, Công báo 1105+1106 tr.12–13](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=12): ba nhóm hữu hình, vô hình và thuê tài chính, ở đầu/cuối năm. Cộng riêng nguyên giá, hao mòn và giá trị còn lại; so với B01a .151/.152/.150 hoặc B01b .221/.222/.220, căn cứ Công báo 1103+1104 tr.17 và 27. Hao mòn ghi trị số dương trong dữ liệu B09, dấu âm trên B01; không gộp BĐS đầu tư và không suy diễn số của nhóm chưa nhập. Chưa kiểm hai cột tăng/giảm hoặc phần thuyết minh bằng chữ.
- TT133 [B09 V.4, Công báo 1105+1106 tr.12](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=11) cộng bảy nhóm hàng tồn kho trước dự phòng, đối mã 141 của B01a hoặc B01b, không đối mã 140 và không cộng lại các dòng Trong đó. [V.7, tr.14](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=13) cộng mua sắm, xây dựng cơ bản và sửa chữa lớn, đối B01a.170 hoặc B01b.240, không gộp chi phí sản xuất dở dang tại V.4. Thực hiện riêng hai thời điểm; căn cứ hướng dẫn B01 Công báo 1103+1104 tr.17–18, 24–25 và 27.
- TT99 [B09 VII.3, Công báo 1577+1578 tr.87](https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=86) đối giá vốn ròng với B02.11, không gộp giá trị còn lại và chi phí bán/thanh lý BĐSĐT. Giữ dấu khoản dự phòng vào giá vốn; nhập khoản ghi giảm tách riêng theo trị số dương, trừ một lần. [VII.5, tr.88](https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=87) cộng bảy nhóm doanh thu tài chính đã phân loại và so với B02.22; không tính lại phân loại tỷ giá từ sổ. Hướng dẫn B02: Công báo 1579+1580 tr.91–92.
- TT99 [B09 VII.6, Công báo 1577+1578 tr.88–89](https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=88) đối chi phí tài chính sau ghi giảm với B02.23, đối riêng chi phí đi vay **đã tính vào chi phí tài chính** với B02.24; không đưa khoản vốn hóa hoặc cộng lại chi phí đi vay. Căn cứ B02 mục 3.8/3.9 Công báo 1579+1580 tr.92–93. [VII.10, tr.90–91](https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=90) chỉ kiểm cộng các yếu tố chi phí của chính bảng, không đồng nhất với tổng chỉ tiêu chi phí theo chức năng của B02.
- TT133 [B09 V.11–V.12, Công báo 1105+1106 tr.15](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=14): kiểm số dư vay ngắn hạn, dài hạn và gốc thuê tài chính, không cộng lại phần “Trong đó”. B01a.316 hoặc B01b.416/.425 có thể gồm cổ phiếu ưu đãi phân loại nợ nên không kết luận khớp từ tổng V.11 khi chưa tách phạm vi. Dự phòng V.12 gồm bảo hành sản phẩm/hàng hóa, công trình và dự phòng khác; đối chiếu B01a.318 hoặc B01b.417 + .426, theo đầu/cuối năm. Căn cứ hướng dẫn B01 tại Công báo 1103+1104 tr.19–20 và 30–32. Chưa kiểm cột tăng/giảm vay.
- TT99 [B09 V.25–V.26, Công báo 1577+1578 tr.78–79](https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=77): đối số dư dự phòng ngắn/dài hạn của V.25 với B01.322/.343. V.26a đối tài sản thuế sau bù trừ với .272; V.26b lấy thuế phải trả trước bù trừ trừ phần bù trừ có căn cứ để đối .342. Hai phía phải trình bày cùng số bù trừ. Không tự quyết định điều kiện bù trừ cùng đối tượng/cơ quan thuế, không dùng thuế suất tính lại, không mặc định khoản bù trừ chưa nhập bằng 0. Hướng dẫn B01: Công báo 1579+1580 tr.74, 78–79, 82–83.
- TT99 [B09 V.16d/đ, Công báo 1577+1578 tr.72–73](https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=71): V.16d kiểm từng hàng và hàng tổng theo chiều ngang, tổng thanh toán = tiền lãi thuê + nợ gốc, riêng năm nay/năm trước. Không cộng thêm hàng bên liên quan vào các dải thời hạn và chưa kiểm tổng theo chiều dọc. V.16đ cộng gốc vay/thuê và lãi vay/thuê quá hạn riêng tại đầu/cuối năm. Không đồng nhất lịch thanh toán gồm lãi hoặc số quá hạn với số dư B01 hoặc dòng tiền thực thu/thực chi B03.
- TT99 [B09 V.20/V.22](https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=74): đối số dư chi phí phải trả ngắn/dài hạn với B01.316/.334 và doanh thu chờ phân bổ với B01.319/.337. Không bù trừ hai kỳ hạn hoặc cộng thông tin rủi ro không thực hiện hợp đồng thành một khoản doanh thu nữa. Căn cứ hướng dẫn B01 Công báo 1579+1580 tr.77–78, 80–81.
