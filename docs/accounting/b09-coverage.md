# Phạm vi B09 đã kiểm và chưa kiểm

Áp dụng cho báo cáo năm riêng của đơn vị hoạt động liên tục. Bảng này nói về mô-đun **Lập/Kiểm tra BCTC đa thông tư**, không coi các ô văn bản của luồng MISA TT99 là một phép kiểm thuyết minh. Phần nào chưa có dữ liệu, quy tắc hoặc kết quả độc lập thì không được đánh dấu đã nghiệm thu.

| Chế độ | Có phép kiểm số liệu | Chưa có hoặc chưa đủ |
|---|---|---|
| TT99, B09-DN mục V | V.1 tổng tiền không bị hạn chế (B01.110); V.3 và V.17 số dư phải thu/phải trả theo hai kỳ hạn; V.7 giá gốc và dự phòng tồn kho; V.9–V.11 số đầu/cuối kỳ cho nguyên giá, hao mòn, giá trị còn lại. | V.2, V.4–V.6, V.8, V.12–V.16 và V.18–V.32. Các mục đã hỗ trợ vẫn chưa đối chiếu mọi đối tượng, ngưỡng thuyết minh, biến động, tài sản bảo đảm hoặc giải trình. |
| TT99, mục VII | VII.1a phần số phát sinh, VII.2–VII.6 phần số đã liệt kê, VII.10 cộng theo yếu tố, VII.11 thuế hiện hành/hoãn lại và phần tổng tiền. | VII.1b/c, VII.7–VII.9, bảng phân tích chênh lệch thuế và thông tin văn bản chưa kiểm. Không tự lấy số ghi sổ làm bằng chứng cho thuyết minh. |
| TT99, phần khác | Chưa nghiệm thu chính thức. | Thông tin/mô tả doanh nghiệp, chính sách, phần bổ sung B03 và các cam kết, sự kiện, bên liên quan, giả định và ước tính. |
| TT133, B09-DNN mục V | V.1 tiền; V.3a/b và V.9a/b công nợ; V.4 tồn kho trước dự phòng; V.5 số đầu/cuối năm của TSCĐ; V.7 xây dựng dở dang; V.11 kiểm cộng số dư vay/thuê; V.12 đối chiếu dự phòng phải trả với B01. | V.2, V.3c–đ, V.6, V.8, phần còn lại V.9, V.10, V.13–V.16; chưa đối chiếu V.11 với B01 khi chưa tách các cấu phần ngoài phạm vi, hoặc kiểm các cột tăng/giảm V.11. Chưa kiểm hai cột tăng/giảm của V.5 hoặc nội dung giải trình. |
| TT133, mục VI | VI.1a–VI.6 đối chiếu phần đã định nghĩa với B02; VI.7–VI.8 kiểm tổng nội bộ của bảng; VI.9 đối B02.51 cùng năm. | Không coi VI.7–VI.8 luôn bằng B02.31/.32 nếu chưa xử lý phạm vi lãi/lỗ và cách trình bày. Chưa kiểm VI.1b/c hoặc nội dung pháp lý dạng diễn giải. |
| TT58 | Bộ mẫu B01-DNSN/B02-DNSN trong trường hợp Điều 10 đã xác minh. | Không dùng B09-DNSN của một chế độ khác để bổ sung cho TT58. Không khẳng định mọi phương pháp tính thuế đều phải lập BCTC. |

**Nguồn mẫu:** [TT99, Phụ lục IV bản Công báo](https://congbao.chinhphu.vn/tai-ve-van-ban-so-99-2025-tt-btc-46529-59652?format=pdf#page=52), [TT133, Phụ lục 2 bản Công báo](https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15526?format=pdf#page=8), [TT58 bản Công báo](https://congbao.chinhphu.vn/van-ban/thong-tu-so-58-2026-tt-btc-469663.htm). Căn cứ theo từng chỉ tiêu ở `indicator-mapping.md`.

**Mẫu tệp bên ngoài:** [MISA SME](https://helpsme.misa.vn/2026/kb/nhap-khau-so-ky-truoc-nam-truoc-len-bao-cao-tai-chinh/) mô tả cột Chỉ tiêu, Mã số, Thuyết minh; [FAST Accounting 12](https://fa12help.fast.com.vn/index.php/fa12help/thuyet-minh-bao-cao-tai-chinh/) có cả kiểu một trang một sheet và kiểu gộp. Tài liệu và ảnh minh họa không phải bằng chứng đọc được tệp xuất trực tiếp. Trước khi công bố hỗ trợ, cần một XLSX đã ẩn danh cho từng chế độ xuất/mẫu muốn hỗ trợ, thông tin phiên bản, kỳ, kỳ so sánh và bộ số kiểm độc lập. Không dùng file được dựng theo ảnh để báo PASS cho phần mềm nguồn.
