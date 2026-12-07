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

## Phase 1–5: lát cắt TT58 chạy được, chưa nghiệm thu các phase
- Core dùng BigInt từ fixed-point có sẵn. Phân biệt số 0/không phát sinh/thiếu/không áp dụng và giữ nguồn; mọi phép cộng trừ kết quả kiểm tra chính xác tới chữ số lưu trữ, không dùng tolerance.
- Registry dùng ngày bắt đầu kỳ và bốn nhánh sổ Điều 5–8, phân biệt nghĩa vụ theo Điều 10; chặn ngoại lệ chưa rà soát. Delivery chỉ mở bản nháp, không gọi kết quả là chuẩn nộp.
- TypeScript định nghĩa đầy đủ 19 mã trên hai mẫu TT58 theo Điều 10. B01 đối chiếu 200=500; B01 và B02 tính tổng công thức. Mẫu TSV chứa chỉ tiêu đã tổng hợp, không giả nhận import sổ kế toán hoặc MISA/FAST. Báo trùng mã/kỳ và tham chiếu dòng; số liệu thiếu không được bù bằng 0.
- Kiểm tra độc lập cho số chép từ báo cáo TT58, hiện chênh lệch ngay cả 0,000001, không chỉnh số người dùng nhập. Đối chiếu sổ ở trạng thái NOT_VERIFIABLE.
- Snapshot SHA-256 ghim dữ liệu, căn cứ, kỳ và phiên bản; thay file/kỳ/cấu hình mất bản kiểm tra đang mở. Excel nháp và bản in/lưu PDF đều đọc cùng snapshot, không tính lại. Không có endpoint ghi dữ liệu tài chính.
- File: src/accounting/, src/AccountingPanel.tsx, src/App.tsx, src/styles.css, tests/accounting-tt58.test.ts, tests/e2e/accounting-tt58.spec.ts.
- Test: npm test PASS 107 ca ở lát cắt TT58, gồm golden tự tính, kiểm tra số lớn hơn 2^53, trường hợp lỗ, lỗi lệch nhỏ, TSV, snapshot và Excel round-trip. Typecheck/Vite build PASS; Chromium bị sandbox từ chối tạo socket trong lần đầu chạy, tiếp tục kiểm tra bằng trình chạy phù hợp. PDF text/visual, WebKit, HTKK và nghiệm thu toàn hệ thống chưa xác minh.
- TT133: máy cloud đã thử bản PDF theo tài liệu VBPL/Công báo; một số URL tài liệu trả 503 hoặc timeout. Không bật template TT133 bằng công thức TT99. TT99: đã tải đủ 10 phần Công báo, đối chiếu mẫu B02 ở Công báo 1577+1578 tr.45–46 (khớp các phép tổng đang liệt kê trong source); chưa rà toàn bộ các quy tắc đầu vào. B03 gián tiếp và B09 đầy đủ còn mở.
- GitHub: Phase 0 ở 7742765a5c80a17e7eb4cf3eb9a33e561dd518a7. SHA của lát cắt này xem lịch sử nhánh. CI mới chưa chốt. Không cập nhật production.

## Batch tiếp theo: B02-DNN mặc định và hồi quy TT99
- TT133: xác minh thêm Điều 71 và phần B02-DNN tr.35–38 từ bản Công báo; đối chiếu bản quét TT46 tr.3–4. Thêm 16 mã B02-DNN, công thức và bộ kiểm số học độc lập có selector. TT133 mới hỗ trợ kiểm B02 từ TSV chép số; engine lập B02 từ chỉ tiêu đã tổng hợp có unit test nhưng chưa mở luồng lập đầy đủ.
- TT99: đổi ngày bắt đầu/kết thúc hoặc loại công ty làm mất duyệt mapping cũ; giữ nguyên các sổ và số liệu, báo cần duyệt lại. Kiểm thử bảo toàn nguồn và không ảnh hưởng khi chỉ đổi tên hiển thị.
- Chromium TT58 có E2E thật, viewport 375 px và desktop; Excel mở lại trong unit test. Chromium in PDF 3 trang A4, pdftotext đọc được số 9007199254740993.01 và tiếng Việt; đã kiểm hình trang B01 bản nháp. Chưa xác minh layout PDF mọi mẫu/kỳ. CI được bổ sung bước WebKit cho luồng mới; môi trường cloud thiếu libgtk-4, libgraphene, libwoff2 cho WebKit.
- Tình trạng: chưa mở chính thức bất cứ định dạng nào của engine mới; chưa chạy HTKK round-trip, chưa release. Cloudflare check của lát cắt 4014ae7 báo FAIL; GitHub unit PASS. Không dùng marker release, không chạy deploy hoặc sửa database.
- Kết quả tại batch tiếp: npm test 110/110 PASS, typecheck/Vite PASS, cả ba ca UI mới Chromium PASS. Build CI của 4014ae7 trước bản sửa locator FAIL; xem lại baseline và CI đầu nhánh mới, không lấy test cũ làm chứng nhận.

## Phase 6: backend không nhận dữ liệu, bước đầu chuyển nhập TT99 sang Web Worker
- Đọc tệp TT99 bằng Worker riêng trong trình duyệt, không gửi dữ liệu ra mạng. Kiểm tra tệp tối đa 25 MiB trước khi chuyển. Có nút dừng, timeout 45 giây, hủy worker và giữ nguyên hồ sơ đang mở nếu đọc không thành công.
- Đã chạy Chromium với worker bị trì hoãn có chủ đích, nút dừng giữ nguyên hồ sơ. npm test 110/110 PASS và tsc/Vite PASS. Hồi quy rộng với build CDN trên cloud bị chặn ở tải DuckDB; kiểm tra lại dùng chế độ local-assets sẵn có. Build CI trước đó 31/32: lỗi selector test TT58 đã sửa và thử lại thành công. Không tính lần chạy trước là đạt.
- File: src/accounting/tt99-upload.worker.ts, src/accounting/tt99-upload-client.ts, src/TT99Panel.tsx, tests/e2e/accounting-tt58.spec.ts.
- Chưa tách phép tính TT99, chưa giải quyết giới hạn giải nén/ZIP trong thư viện import, chưa có performance/memory test hoặc rà soát bảo mật đầy đủ. Dừng và timeout không thay thế kiểm soát ZIP bomb.
- Windows: đã xác minh Git checkout local; chưa xác minh máy có HTKK ở các vị trí cài đặt đã kiểm tra. Chưa có môi trường thực nghiệm để bật XML.

## Batch B01a-DNN và dependency
- Thêm kiểm tra độc lập B01a-DNN (hoạt động liên tục, mẫu mặc định) từ TSV, cơ sở Công báo 1103+1104 mục 2.2.1, kiểm các tổng/hao mòn/dự phòng/200=500. B02-DNN vẫn kiểm riêng. Không tăng độ bao phủ sang B01b, B03, B09/F01 hoặc khẳng định đối chiếu được với sổ.
- npm audit ban đầu 6 high và 1 moderate ở cây dependency của dev/CLI. Cập nhật Vite 6.4.6, Wrangler 4.171.0 theo kết quả audit; npm ci PASS, npm audit còn 0 ở lockfile tại thời điểm chạy. Không coi npm audit là kiểm tra bảo mật toàn ứng dụng.
- npm test 111/111 PASS, build production PASS, Wrangler dry-run PASS (không phát hành). Chromium hồi quy với local-assets trước bổ sung B01a: 34/34 PASS, gồm hủy nhập TT99. Bài test B01a bổ sung đang chạy kiểm tra cùng suite.
- Chưa nghiệm thu: luồng từ sổ kế toán tự động, đủ bộ TT133 và kiểm toán lại TT99, các đối chiếu mức sổ, bảo vệ giải nén, memory/load, schema và round-trip HTKK. Không merge/deploy.
- Wrangler D1 local PASS: 0001_accounts.sql, 8 lệnh thành công trong DB thử nghiệm rỗng; không có migration mới, không truy cập D1 production. Các ca Chromium TT133/TT58 và hủy nhập TT99 trên code batch mới đều PASS; toàn suite đang chạy kiểm tra hồi quy.

## Phase 3 · B01b-DNN: kiểm tra độc lập
- Thêm 65 mã theo mẫu TT133 mặc định hoạt động liên tục. Kiểm 16 phương trình tổng hợp, 8 dấu âm và 300=600 ở cả hai cột. TSV chọn đúng mẫu, thay mẫu bỏ kết quả cũ, không sửa số người dùng đã chép.
- Nguồn: Công báo 1103+1104, mục 2.2.2 và Phụ lục 2 I.2 tr.85–87. Chưa đối chiếu sổ/kỳ hạn hoặc các mẫu tùy chỉnh, chưa xuất chính thức.
- File: src/accounting/{tt133-b01b,regimes,report,snapshot}.ts, src/AccountingPanel.tsx, tests/accounting-tt133.test.ts, tests/e2e/accounting-tt58.spec.ts.
- Kết quả local: npm test 112/112, build:local PASS, 6/6 ca Chromium BCTC. Ca B01b phát hiện chênh 0.01 VND trên số trên 2^53, không xem cột thiếu là đạt. CI theo SHA nhánh; không merge, deploy hoặc đổi D1.
- Tiếp theo: TT133 B03/F01/B09, đối chiếu nhiều báo cáo và sổ; hoàn thiện TT99/TT58; xác minh XML trên HTKK thật.

## Phase 3 · B03-DNN: phương pháp trực tiếp
- Thêm 24 mã đã đối chiếu Công báo 1103+1104 mục 2.4.4, kiểm 5 tổng và dấu chi ở cả hai kỳ; không quy ô trống thành 0. Kiểm ca khoản thanh lý âm, số âm do tỷ giá, không nhận mã riêng của phương pháp gián tiếp.
- File: src/accounting/{tt133-b03,regimes,report,snapshot}.ts, src/AccountingPanel.tsx, tests/accounting-tt133.test.ts, tests/e2e/accounting-tt58.spec.ts, README và chỉ dẫn pháp lý.
- Local: 113/113 npm test, build:local PASS, 7/7 Chromium BCTC. WebKit local không khởi chạy do thiếu GTK/Graphene/WOFF2; chờ CI. Không có migration hoặc thay đổi production.
- Tiếp theo: đối chiếu B03.60/70 với B01.110 khi tài liệu cùng kỳ/cùng đơn vị; rà soát phương pháp gián tiếp bằng cả công thức và mẫu trình bày gốc. F01/B09, giải trình đầy đủ, và HTKK chưa nghiệm thu.

## Phase 3 · Đối chiếu B01a/B01b và B03-DNN
- Hai chế độ đối chiếu đọc B01 và B03 trực tiếp trong một TSV. Xác nhận cùng doanh nghiệp, kỳ, đơn vị trước khi chạy; đổi file hoặc bỏ xác nhận xóa kết quả. Không áp sai cột năm trước. Tham chiếu Công báo 1103+1104, mục 2.4.4.4 tr.56.
- Lỗi chênh lệch tiền đầu/cuối năm có liên kết tới dòng B03 và bằng chứng từ các giá trị đã chép; thiếu một vế hiển thị NOT_VERIFIABLE. Bảng vẫn giữ nguyên số báo cáo; không đồng nghĩa với đối chiếu sổ.
- File: src/accounting/{report,snapshot}.ts, src/AccountingPanel.tsx, tests/accounting-tt133.test.ts, tests/e2e/accounting-tt58.spec.ts, docs/accounting.
- Local: 114/114 npm test, build:local PASS, 8/8 Chromium BCTC. Kiểm thử rộng và CI theo SHA trên nhánh; không thay đổi D1 hay production. Phương pháp gián tiếp, F01/B09, TT99/TT58 đầy đủ và HTKK vẫn chưa nghiệm thu.

## Lập bản nháp TT133 và kiểm B02 TT99 độc lập
- Mục **Lập BCTC** chọn TT58 hoặc TT133. TT133 cần xác nhận phạm vi/hoạt động liên tục và kỳ 12 tháng, chọn một B01a hoặc B01b, lập cùng B02; có tùy chọn B03 trực tiếp, đối chiếu tiền đầu/cuối kỳ. Chỉ nhận chỉ tiêu đã tổng hợp có căn cứ, không tự map từ sổ. Excel/PDF dùng chung snapshot; bản nháp ghi rõ thiếu B09/F01, không nộp.
- Mục **Kiểm tra BCTC** có B02-DN TT99 độc lập, đúng mã 21 (lãi/lỗ BĐSĐT), loại mã 24 khỏi phép trừ lặp và tính riêng thuế hoãn lại mã 52. Không xác minh EPS hoặc nguồn sổ. Công báo 1577+1578 tr.45–46; TT133 Điều 71, Công báo 1103+1104.
- Local: 117 unit/integration PASS, tsc/Vite PASS, 10 Chromium BCTC PASS. Đã mở lại Excel để so số lớn và xác nhận nội dung bản in có nhãn bản nháp. Không deploy, không đổi D1.

## Kiểm TT99 B01-DN và B03-DN độc lập
- B01 mẫu hoạt động liên tục: đối chiếu 126 mã và 28 công thức (gồm 411a+411b của cổ phần) trực tiếp với các phần biểu mẫu/hướng dẫn của Công báo. Kiểm dấu các chỉ tiêu điều chỉnh giảm, hai cột đầu/cuối năm và tài sản 280 = nguồn vốn 440. Không áp dụng B01-DNKLT.
- B03-DN có hai chế độ riêng (không dùng cấu trúc TT133). Kiểm công thức kinh doanh, đầu tư, tài chính, tỷ giá và tiền cuối kỳ; số thiếu không thành 0. Thay phương pháp yêu cầu nạp đúng TSV mới.
- File: src/accounting/{tt99-b01,tt99-b03,regimes,report,snapshot}.ts, src/AccountingPanel.tsx, tests/accounting-regimes-workflow.test.ts, tests/e2e/accounting-tt58.spec.ts. Mẫu, số liệu và căn cứ xem indicator-mapping.md.
- Kiểm thử local: 119 unit/integration PASS, gồm biến thể vốn cổ phần, sai dấu, sai số, thiếu dòng, chọn sai phương pháp. Chạy Chromium và build/dry-run; kết quả cuối theo SHA và CI của nhánh.
- Không tuyên bố đã đối chiếu sổ, kiểm tra B09, hoặc nghiệm thu XML. Tiếp theo: TT133 gián tiếp/F01/B09, đối chiếu và nhập sổ TT58, rà soát hoàn chỉnh nguồn kế toán TT99 và HTKK round-trip.

## TT133: B03 gián tiếp và kiểm tra F01-DNN
- B03 gián tiếp: lập bản nháp từ chỉ tiêu có căn cứ và kiểm tra độc lập theo mẫu TT133; không tái sử dụng mã 08 của TT99. Chọn phương pháp riêng; đổi phương pháp cần nạp tệp đúng mẫu. Kiểm B03.01 so với B02.50 cho cùng kỳ khi lập nháp; giữ đối chiếu tiền B03.60/70 với B01.110.
- F01-DNN: nhập mẫu TSV cục bộ, kiểm số dư đầu + biến động = số dư cuối theo giá trị Nợ trừ Có từng dòng; kiểm 6 tổng và 3 quan hệ Nợ/Có khi phạm vi đủ và không cộng trùng. Ô trống/thiếu nguồn không thành 0. Bảo toàn số lớn và lỗi có tên tệp/dòng gốc. Chưa tự lập/nộp F01 từ sổ.
- Nguồn: TT133 Công báo 1103+1104 mục 2.4.4.1.2 tr.45–51; 1105+1106 Phụ lục 2, mẫu B03 gián tiếp và F01. Căn cứ chi tiết xem indicator-mapping.md.
- Files: src/accounting/{tt133-b03,tt133-f01,F01Panel,report,regimes,snapshot}, src/AccountingPanel.tsx, tests/accounting-f01.test.ts, tests/accounting-regimes-workflow.test.ts, tests/e2e/accounting-tt58.spec.ts. 122 unit/integration PASS; CI chưa xác nhận. Chưa nghiệm thu B09 và đối chiếu sổ; không merge hoặc deploy.

## TT58: thêm nguồn chi tiết và đối chiếu hai chỉ tiêu B01
- Nhập tùy chọn TSV cho tiền và TSCĐ: cộng tiền mặt/tiền gửi không kỳ hạn, tính giá trị còn lại theo từng TSCĐ. Bao phủ cột cuối/đầu năm độc lập. Đọc cục bộ, dùng BigInt và giữ bằng chứng từng dòng. Bắt mã trùng, thiếu nhóm, hao mòn không hợp lệ và nhập trùng tổng với chi tiết; số báo cáo kiểm độc lập không bị ghi đè.
- Căn cứ Điều 10.2.2.1.b1, Công báo 323 tr.108. Chỉ xử lý nguồn đã được người dùng phân loại và xác nhận; chưa nhập định dạng gốc của phần mềm kế toán, chưa hỗ trợ cả hệ sổ.
- Files: src/accounting/{core,report,snapshot,regimes,tt58-ledger-bridge,TT58DraftPrint}, src/AccountingPanel.tsx, tests/accounting-tt58-books.test.ts và E2E. Local 124 unit/integration, 15 Chromium BCTC, typecheck và Vite đều PASS; kiểm WebKit qua CI.
- Tiếp theo không chờ HTKK: TT133 B09 và lập F01 từ dữ liệu đã xác minh; mở rộng nguồn và đối chiếu TT58 theo từng sổ; TT99 đối chiếu B01/B02/B03 với nhau và kiểm B09. Chỉ bật XML khi từng bộ đã round-trip thật.

## TT99: kiểm tra chéo một bộ B01/B02/B03
- Một TSV kiểm được số học từng mẫu và đối chiếu tiền đầu/cuối năm, cùng lợi nhuận trước thuế nếu B03 gián tiếp. Có 4 tổ hợp theo loại hình và phương pháp; không tự chọn, không dùng số năm trước làm số hiện tại và không thay số báo cáo.
- Nguồn: Phụ lục IV, Công báo 1581+1582 mục 4.1 và 4.4; xem indicator-mapping.md. Giữ NOT_VERIFIABLE khi thiếu một vế, đúng mẫu không đồng nghĩa đã đối chiếu sổ.
- Files: src/accounting/{report,snapshot,regimes}.ts, src/AccountingPanel.tsx, tests/accounting-regimes-workflow.test.ts, tests/e2e/accounting-tt58.spec.ts. 125 unit/integration, 16 Chromium BCTC, build và Wrangler dry-run PASS. Chưa có đối chiếu B09, nghiệm thu đủ bộ hoặc HTKK.

## TT133: lập và kiểm tra phần B09-DNN VI.7–VI.9
- Tùy chọn thêm ba bảng số liệu thuyết minh vào bộ B01/B02, tính Cộng thu nhập khác, Cộng chi phí khác và tổng chi phí thuế TNDN hiện hành từ chi tiết có căn cứ. Bản nháp Excel/PDF dùng chung snapshot; giữ số âm và đánh dấu phạm vi chưa đầy đủ.
- Kiểm độc lập ba tổng và đối chiếu VI.9 với B02.51 năm nay/năm trước, sau xác nhận cùng đơn vị, doanh nghiệp và kỳ. Không thay số báo cáo; thiếu số không xem là 0. Phần còn lại của B09 luôn chưa xác minh.
- Nguồn: mẫu B09 Công báo 1105+1106 tr.18 và hướng dẫn B02 Công báo 1103+1104 tr.38; xem indicator-mapping.md. File: AccountingPanel, accounting/{tt133-b09,report,regimes,snapshot}, test TT133 và E2E.
- PASS 127 unit/integration; 16 ca Chromium BCTC hồi quy và 1 ca B09 chạy lại PASS sau sửa locator phân biệt hoa/thường. Typecheck, Vite và Wrangler dry-run PASS. CI/WebKit batch này chưa xác minh. Chưa merge/deploy; tiếp tục lập F01.

## TT133: lập bản nháp F01-DNN từ sáu cột nguồn
- Thêm tệp TSV Sổ Cái/F01 kỳ trước đã trích, kiểm căn cứ từng dòng. Giữ nguyên sáu cột, tự tính dòng tổng có đủ bằng chứng; không lấy tổng nhập tay, không suy diễn số dư khi thiếu và không cộng cả cấp cha và cấp con. Đối chiếu ròng từng tài khoản và ba cặp Nợ/Có. Chưa đối chiếu tự động với sổ gốc.
- F01 xuất cùng snapshot TT133 ra Excel, có sheet nguồn số liệu và bản in cho PDF. Thay doanh nghiệp/kỳ/tệp phải xác nhận lại. Điều 83.2, Công báo 1103+1104 tr.69–70 và mẫu ở Công báo 1105+1106 tr.32.
- File: AccountingPanel, accounting/{tt133-f01,F01DraftTable,snapshot,regimes,tt58-excel,TT58DraftPrint}, test F01 và E2E. PASS 129 unit/integration, 18 Chromium BCTC, typecheck/Vite/Workers dry-run. WebKit CI và PDF phân trang chưa xác minh; không merge/deploy.

## TT58: lập và đối chiếu 7 chỉ tiêu B01 với số dư đã bóc tách
- Thêm 120 phải thu, 130 tồn kho, 310 phải trả, 320 thuế còn phải nộp và 410 vốn thực góp, bên cạnh 110/140. Tính từ số dư người dùng phân loại từ sổ, giữ nguồn từng dòng và mỗi kỳ riêng; không lấy thuế nộp thừa, vốn cam kết, hoặc bù trừ công nợ. Các phép đối chiếu không ghi đè báo cáo.
- Chấp nhận tiêu đề TSV cũ, có mẫu mới được mở rộng. Chặn trùng mã dòng/cột trong cùng kỳ và nhập trùng tổng với chi tiết ở chế độ lập. Mở phần còn lại sau khi rà soát căn cứ, chưa đọc sổ gốc từ Excel/MISA tự động.
- Căn cứ TT58 Điều 9.1.1, 9.1.4 và Điều 10.2.2.1.b1–b3, Công báo 323 tr.97–98 và 108–109. File: accounting/{tt58-ledger-bridge,report,regimes}, AccountingPanel, test sổ TT58 và E2E. PASS 131 unit/integration, 18 ca Chromium BCTC và build cục bộ. Phần hồi quy Chromium ngoài BCTC và CI/WebKit đang kiểm.

## TT99: kiểm tra phần thuyết minh tiền và thuế
- Thêm bộ kiểm độc lập B01/B02 và trích B09, hai biến thể doanh nghiệp. Kiểm tổng tiền không bị hạn chế V.1, chi phí thuế và chi tiết hoãn lại VII.11; đối chiếu với B01.110, B02.50/.51/.52 đúng kỳ. Không thay số nguồn, không biến ô thiếu thành 0, không suy từ khoản hạn chế hoặc giả định số thuế.
- Nguồn: TT99 Phụ lục IV, Công báo 1577+1578 tr.56–57, 91–92 và 1579+1580 tr.57, 94–95. Files: accounting/{tt99-b09,report,regimes}, AccountingPanel, tests kế toán và E2E. PASS 132 unit/integration, 19 Chromium BCTC, build local. Chưa kiểm toàn bộ B09 hoặc đối chiếu sổ gốc; XML/HTKK vẫn chưa xác minh.
- Hồi quy của batch TT58 ngay trước đó: **48/48 Chromium toàn repo**, build chuẩn và Wrangler dry-run PASS; không deploy. WebKit/CI batch mới còn chờ.

## TT58: lập và kiểm B01/B02 từ TSV chi tiết đã phân loại
- Bao phủ nguồn cho toàn bộ chỉ tiêu đầu vào hai mẫu Điều 10 (thêm B01.150/420/430 và B02.01/02/10). Tách số dư khỏi phát sinh, không nhầm chi phí thuế kỳ với thuế còn nợ; giữ lợi nhuận âm. Không tự tính quy định thuế từ sổ thiếu.
- Cho lập nháp chỉ với TSV sổ, không cần tệp tổng hợp rỗng. Kiểm độc lập vẫn cần báo cáo đã lập để so và không ghi đè số. Chưa tự phân loại/chuyển đổi định dạng xuất trực tiếp từ phần mềm, chưa đối chiếu sổ gốc toàn diện.
- Căn cứ TT58 Điều 10.2.2.1/2, Công báo 323 tr.108–111. Files: accounting/{tt58-ledger-bridge,report,regimes}, AccountingPanel, test sổ TT58 và E2E. PASS 133 unit/integration và 20 Chromium BCTC, typecheck/Vite. Chưa xác minh CI/WebKit cho đầu nhánh.

## TT99: lập bản nháp trực tiếp/gián tiếp trong luồng dùng chung
- Thêm chế độ TT99 cho báo cáo năm riêng, hoạt động liên tục, hai loại hình doanh nghiệp, kiểm ngày hiệu lực tại Điều 31. B01/B02/B03 tạo từ chỉ tiêu nguồn có căn cứ; chọn trực tiếp hay gián tiếp và có thể thêm phần B09 đã kiểm. Chuyển phương pháp phải nạp nguồn mới. Giữ nguyên luồng BCTC TT99 đọc MISA trước đó.
- Cross-check tiền đầu/cuối năm, lợi nhuận trước thuế khi gián tiếp và phần tiền/thuế B09, không điền số còn thiếu. Excel/PDF dùng chung snapshot, không có xuất chính thức; hiển thị thiếu B09 nếu không kèm. Chưa tự lập B03 gián tiếp từ nhật ký MISA.
- Files: AccountingPanel, accounting/{report,snapshot,regimes,tt58-excel,TT58DraftPrint}, test nghiệp vụ và E2E. PASS 134 unit/integration, 21 Chromium BCTC, build chuẩn và local, Wrangler dry-run. Dữ liệu mẫu tính tay; WebKit/CI và HTKK chưa xác minh, chưa merge/deploy.

## TT133: bổ sung V.1 và kiểm chéo B01/B02/B09
- Đối chiếu tiền từ B09 V.1 với B01a hoặc B01b.110 cả đầu và cuối năm; giữ kiểm VI.9 với B02.51 theo năm tương ứng. Cùng doanh nghiệp/kỳ/đơn vị phải xác nhận. Hỗ trợ lập nháp V.1 và kiểm độc lập số báo cáo, không sửa số. B03/F01 vẫn là các luồng riêng; B09 chưa đủ mẫu.
- Hiệu chỉnh tham chiếu VI.7–VI.9 từ tr.26 (biến thể không hoạt động liên tục) sang tr.18 mẫu hoạt động liên tục; đã đối chiếu ba bảng có cùng dòng và phép tổng, không đổi công thức. Mẫu V.1 ở tr.11. File: AccountingPanel, accounting/{tt133-b09,report,snapshot,regimes,TT58DraftPrint,tt58-excel}, docs và test BCTC.
- PASS 135 unit/integration, 22 Chromium BCTC và Vite/typecheck. Chưa có kết quả HTKK, chưa merge/deploy.

## Kiểm tra BCTC: thêm đọc XLSX cục bộ cho cả ba thông tư
- Màn Kiểm tra có mẫu XLSX và đọc bộ sheet đúng schema KySheet, VND, mã/tên và hai kỳ. Giữ số chính xác, ô trống, số âm trong ngoặc, dẫn tới ô Excel; chặn sai mẫu, trùng, công thức lỗi/thiếu cache thay vì bỏ qua. Báo cáo đã lập giữ nguyên số nguồn.
- Worker cục bộ có dừng/timeout; kiểm giới hạn ZIP và dung lượng giải nén thực, CRC, cấu trúc đường dẫn và từ chối DTD/liên kết ngoài trước SheetJS. Giới hạn 4 MiB nén, 16 MiB giải nén. Không mở mọi biến thể ZIP/XLSX; chưa hỗ trợ báo cáo MISA/FAST nguyên bản, .xls, PDF và XML HTKK ở bộ kiểm độc lập.
- Files: AccountingPanel, accounting/{report-xlsx*,xlsx-guard,tt58-excel}, test XLSX và E2E. PASS 139 unit/integration, 23 Chromium BCTC; ca XLSX chạy lại trên build production PASS; Wrangler dry-run PASS. CI [TT58 ffeb4d5](https://github.com/duongtuanvu/excel/actions/runs/47744666459) xác nhận npm ci/build, Chromium và WebKit PASS, release skipped; kết quả này không thay cho CI batch mới.

## TT99/TT133: kiểm một lượt B01, B02, B03 và phần B09 đã hỗ trợ
- Thêm lựa chọn bộ bốn báo cáo từ TSV hoặc XLSX mẫu KySheet, phân theo biến thể B01/loại hình và B03 trực tiếp hoặc gián tiếp. Yêu cầu xác nhận cùng doanh nghiệp, kỳ và đơn vị; không tự chọn mẫu.
- Cùng một snapshot kiểm tiền đầu/cuối kỳ và lợi nhuận trước thuế khi B03 gián tiếp, tiền/thuế trong B09, giữ các phép số học riêng từng thông tư. Chưa kiểm toàn bộ B09, F01 TT133 vẫn có chế độ riêng; dữ liệu thiếu luôn giữ trạng thái chưa xác minh.
- Files: AccountingPanel, accounting/{report,snapshot,regimes}, test nghiệp vụ và E2E. PASS 140 unit/integration, 24 Chromium BCTC, build/typecheck. Chưa merge/deploy.

## Kiểm tra: xem số đối chiếu, căn cứ và mở đúng dòng
- Chi tiết lỗi nêu số trên báo cáo, số kỳ vọng, công thức, hướng rà soát và các ô/tệp làm căn cứ. Bấm mã chuyển đúng tab và focus dòng; F01 bản nháp mở thêm dòng nếu ở sau trang hiện tại. Không trỏ liên kết giả khi vấn đề cấp bộ hoặc chưa có dòng nguồn.
- Files: AccountingPanel, accounting/{F01DraftTable,ReviewIssue}, test E2E. PASS build/typecheck, 25 Chromium BCTC. Không thay công thức hoặc dữ liệu đầu vào; chưa release.

## Ba thông tư: kiểm số đầu năm B01 với số cuối năm trước
- Tùy chọn thêm B01 năm trước dạng TSV khi bộ kiểm có B01 tương ứng. Chỉ chạy với hai năm tài chính đủ 12 tháng, liền nhau, cùng mẫu/chế độ/đơn vị và sau xác nhận cùng doanh nghiệp. Từ chối ghép tự động hai chế độ hoặc kỳ trước ngày áp dụng.
- Dùng cột đầu năm của kỳ hiện tại và cuối năm của kỳ trước, không lẫn cột. Giá trị lệch cần giải trình (REVIEW_REQUIRED), không quy kết sai khi chưa kiểm hồi tố. Ô thiếu không thành 0; bằng chứng ghim cả hai tệp vào snapshot. Không hỗ trợ tự quy đổi số so sánh giữa thông tư.
- Files: AccountingPanel, accounting/{prior-balance,snapshot,regimes}, unit và E2E. PASS 142 unit/integration, 26 Chromium BCTC, Vite/typecheck. WebKit đã PASS trên nhánh XLSX [5a3ffe7](https://github.com/duongtuanvu/excel/actions/runs/47745320727); chưa thay cho CI batch này.

## TT133 B09: thêm doanh thu, giảm trừ, giá vốn và doanh thu tài chính
- Bổ sung các phần số liệu VI.1a–VI.4 theo Công báo 1105+1106 tr.16–17. Giữ các khoản ghi giảm giá vốn dạng âm; đối chiếu tổng với B02.01/.02/.11/.21 và phân biệt doanh thu khác thuộc bán hàng với thu nhập khác VI.7.
- Mở rộng test bằng bộ giá trị sinh theo seed cố định và số kiểm kỳ vọng tính BigInt độc lập: bất biến tài sản/nguồn vốn TT58, lợi nhuận và thuế TT99/TT133, đột biến 1 VND, số lớn. Không phải dữ liệu doanh nghiệp thật, chưa bao phủ mọi chỉ tiêu.
- Files: AccountingPanel, accounting/{tt133-b09,report,regimes}, docs và test nghiệp vụ/invariants/E2E. PASS 145 unit/integration, 26 Chromium BCTC, Vite/typecheck. Hồi quy toàn bộ Chromium đang chạy. Chưa nghiệm thu B09 đầy đủ, đối chiếu mọi sổ, HTKK hoặc phát hành.

## Cảnh báo phân tích B02: biến động doanh thu và chi phí
- Tùy chọn cho cả ba thông tư khi có B02, mặc định tắt. Ngưỡng cấu hình 1–1.000%, xác nhận số hai năm có thể so sánh; so chính xác bằng BigInt, không có chia cho 0. Tách WARNING khỏi ERROR; không kết luận sai phạm hoặc tự chỉnh nguồn.
- Phạm vi chỉ doanh thu và giá vốn/chi phí, không khẳng định phát hiện toàn bộ bất thường. Files: AccountingPanel, accounting/{anomalies,snapshot,ReviewIssue}, test và test-strategy.md. PASS 146 unit/integration, 27 Chromium BCTC và build/typecheck. Hồi quy toàn bộ 56/56 Chromium trên commit trước (42c7495) PASS; không merge/deploy.

## Xuất kết quả kiểm nội bộ và kiểm thực tế bản in
- Kiểm tra BCTC có tệp XLSX nội bộ riêng, ghim SHA-256, giá trị nguồn/đối chiếu, công thức, chênh lệch và dẫn chiếu từng phép. Không biến tên tệp hoặc căn cứ bắt đầu bằng dấu = thành công thức. Không phải BCTC chính thức/HTKK.
- Phát hiện và sửa thanh menu tràn ngang tại viewport 768, tiêu đề F01 tách khỏi bảng khi in và số tiền lớn TT58 bị xuống dòng. Retest 320/375/768/1280, bộ kiểm và tải nội bộ PASS. Xuất PDF Chromium thật cho TT58, F01 TT133 và B03 gián tiếp TT99: A4, đọc lại được văn bản; TT58 giữ nguyên 9007199254740993.01, kiểm hình trang F01 có tiêu đề/bảng/ký trên cùng trang. Chưa nghiệm thu in mọi báo cáo/dữ liệu.
- Files: accounting/{tt58-excel,TT58DraftPrint,F01DraftTable,panel.css}, AccountingPanel, CSS header và tests. PASS 147 unit/integration, 5 ca chạy lại trên build sau sửa; full trước sửa ghi nhận 56 PASS và 1 fail ở viewport 768, không coi là full PASS. CI [42c7495](https://github.com/duongtuanvu/excel/actions/runs/47746079864) xác nhận Chromium/WebKit PASS trước batch này.

## TT99 B09 V.7: nối chi tiết tồn kho với B01
- Hỗ trợ tám nhóm tồn kho giá gốc/dự phòng đầu và cuối năm trong bản nháp và bộ kiểm độc lập. Đối chiếu B01.141/.142/.140 với giá gốc, dấu dự phòng, và giá trị thuần; không nhầm dở dang hoặc thiết bị dài hạn, không tự sửa số âm. Không bao phủ giải trình tồn kho kém phẩm chất và thế chấp.
- Nguồn Công báo 1577+1578 tr.63 và 1579+1580 tr.62–63. Files: accounting/{core,report,regimes,tt99-b09}, AccountingPanel, unit/E2E. PASS 148 unit/integration, 28 Chromium BCTC, build chuẩn/local và Wrangler dry-run. Hồi quy toàn repo tiếp tục chạy; chưa merge/deploy.

## TT99 B09 VII.1a/VII.2/VII.4: doanh thu, giảm trừ, lãi/lỗ BĐSĐT
- Tính và kiểm tổng theo hai kỳ. Tách doanh thu xây dựng phát sinh khỏi lũy kế và tách lãi/lỗ BĐSĐT khỏi doanh thu hàng hóa, so với B02.01/.02/.21. Test cố ý cộng lũy kế 900 để bắt sai, và kiểm giá trị thanh lý lỗ.
- Nguồn Phụ lục IV, Công báo 1577+1578 tr.86–88; files AccountingPanel, accounting/{tt99-b09,report,regimes}, docs và tests. PASS 149 unit/integration, 28 Chromium BCTC và build/typecheck. Hồi quy 58/58 Chromium + build/dry-run PASS tại batch nền 80f48ca. XML/HTKK và B09 đầy đủ vẫn chưa nghiệm thu.

## TT133 B09 VI.5/VI.6: kiểm chi phí tài chính, lãi vay và chi phí quản lý
- So B02.22/.23/.24 với chi phí tài chính ròng, lãi vay đã tính chi phí và chi phí bán hàng/quản lý sau giảm. Khoản ghi giảm nhập trị số dương và trừ một lần; số thiếu hoặc dấu không đúng không suy diễn thành số khớp. Chưa xác minh phần vốn hóa lãi vay trực tiếp từ sổ.
- Nguồn B09 VI.5/VI.6 Công báo 1105+1106 tr.17–18, B02 mã 22–24 Công báo 1103+1104 tr.37. Files: accounting/{tt133-b09,report,regimes}, tài liệu và test. PASS 150 unit/integration, 28 Chromium BCTC, typecheck/Vite và Wrangler dry-run. B09 toàn bộ, định dạng gốc MISA/FAST ở chế độ kiểm, kiểm toán nghiệp vụ và XML HTKK chưa nghiệm thu.

## TT99 B09 V.3/V.17: đối chiếu công nợ
- Thêm kiểm giá trị ghi sổ phải thu khách hàng và phải trả người bán, tách ngắn/dài hạn và đầu/cuối năm, với B01.131/.211/.311/.331. Không lấy dự phòng, không cộng phần bên liên quan hoặc quá hạn lần hai. Chưa kiểm chi tiết từng đối tượng/trần công bố trong phần B09.
- Căn cứ Công báo 1577+1578 tr.59–60, 73–74; hướng dẫn B01 tại Công báo 1579+1580 tr.60, 66, 76, 80. PASS 151 unit/integration, 28 Chromium BCTC và typecheck/build.

## TT99: sổ 131/331 đối chiếu B01-DN
- Nhận TSV số dư chốt sổ theo đối tượng, kỳ đầu/cuối năm, bên Nợ/Có, kỳ hạn đã phân loại. Đối chiếu tám mã B01.131/.132/.211/.212/.311/.312/.331/.332; không bù trừ số dư, không tự phân loại, giữ căn cứ từng dòng. Từ chối số âm, trùng đối tượng trong cùng nhóm và ô trống. Ô không phát sinh phải ghi rõ KPH hoặc 0.
- Chỉ kiểm nhóm sổ người dùng xác nhận đủ dữ liệu, không tự coi mọi sổ đã đối chiếu. Không nhập trực tiếp MISA/FAST. Căn cứ Phụ lục IV Công báo 1579+1580 tr.60/66/76/80. PASS 153 unit/integration, 29 Chromium BCTC, typecheck/build.

## TT133: B09 V.3/V.9 đối chiếu công nợ với B01a/B01b
- Kiểm độc lập bốn dòng phải thu/phải trả và trả trước/nhận trước theo đầu/cuối năm. B01a dùng tổng, B01b cộng đúng ngắn hạn và dài hạn từ hai mã có căn cứ. Không cộng lần hai dòng “Trong đó”; thiếu một kỳ hạn không coi là 0.
- Căn cứ V.3 tr.11 và V.9 tr.14, Công báo 1105+1106. PASS 154 unit/integration, 29 Chromium BCTC và typecheck/build. Chưa đầy đủ B09; hoãn XML.

## TT133: đối chiếu sổ chi tiết 131/331 với B01a và B01b
- B01a tổng hợp hai nhóm kỳ hạn khi đã xác nhận đủ từng nhóm; B01b đối chiếu từng kỳ hạn theo mã riêng của mẫu. Thiếu kỳ hạn ở B01a trả NOT_VERIFIABLE, không coi là 0; giữ dấu vết từng dòng sổ.
- Căn cứ phụ lục TT133, Công báo 1103+1104, mẫu B01a/B01b và hướng dẫn các chỉ tiêu phải thu, phải trả. Chỉ xác minh các nhóm sổ do người nhập xác nhận; chưa xác minh định dạng gốc MISA/FAST.
- PASS 155 unit/integration, 30 Chromium BCTC và build/typecheck. Chưa merge/deploy.

## Kiểm BCTC từ XLSX xếp cột theo biểu mẫu
- Nhận thêm thứ tự Chỉ tiêu / Mã số / Thuyết minh / hai kỳ. Kiểm đúng tên sheet, chỉ tiêu, kỳ và đơn vị VND rõ ràng; giữ tọa độ Excel nguồn. Mã được định dạng giữ số 0 đầu dùng đúng ký tự hiển thị; không tự đoán mã từ ô số chung.
- B09 nhiều cấu trúc cột vẫn dùng mẫu bóc tách của KySheet. Chưa có mẫu xuất gốc MISA/FAST đã xác minh, không công bố hỗ trợ trực tiếp. File kiểm là fixture mô phỏng, không có dữ liệu doanh nghiệp thật.
- PASS 156 unit/integration và 31 Chromium BCTC, typecheck/build local. Hồi quy toàn bộ tiếp tục sau lần kiểm E2E mục này.

## TT99 B09 V.9–V.11: đối chiếu tài sản cố định
- Kiểm tra số đầu/cuối năm theo từng nhóm hữu hình, vô hình và thuê tài chính. B09 ghi nguyên giá và trị số hao mòn; B01 đối chiếu theo dấu âm của hao mòn. Kiểm giá trị còn lại riêng, giữ giá trị và căn cứ nguồn; không gộp bất động sản đầu tư. Chưa kiểm bảng biến động trong năm hoặc thuyết minh bằng chữ.
- Căn cứ Phụ lục IV, Công báo 1577+1578 tr.64–67 và 1579+1580 tr.67–69. Files: accounting/{tt99-b09,report,regimes}, AccountingPanel, tài liệu và test.
- PASS 157 unit/integration, 32 Chromium BCTC, typecheck/Vite và Wrangler dry-run. Hồi quy toàn repo 61/61 Chromium PASS ở batch XLSX trước đó. Không merge/deploy.

## TT133 B09 V.5: đối chiếu tài sản cố định với B01a/B01b
- Kiểm nguyên giá, hao mòn và giá trị còn lại của ba nhóm TSCĐ ở cả đầu/cuối năm; hai mẫu B01 dùng mã riêng. Thiếu nhóm thì không kết luận PASS, không đưa BĐS đầu tư vào cùng tổng. Chưa kiểm biến động hoặc sổ tài sản gốc.
- Căn cứ B09 V.5 Công báo 1105+1106 tr.12–13 và hướng dẫn B01 Công báo 1103+1104 tr.17/27. Files: AccountingPanel, accounting/{tt133-b09,tt133-b09-fixed,report,regimes}, tài liệu và test.
- PASS 158 unit/integration, 2 ca Chromium nhắm TT99/TT133 TSCĐ và typecheck/Vite. Chưa merge/deploy.

## TT133 B09 V.4/V.7: đối chiếu tồn kho và xây dựng dở dang
- Kiểm số đầu/cuối năm của bảy nhóm tồn kho trước dự phòng với mã 141 trên cả hai B01, không lấy mã 140 sau dự phòng. Kiểm ba nhóm xây dựng cơ bản dở dang với B01a.170 hoặc B01b.240; không gộp chi phí sản xuất dở dang.
- Căn cứ Phụ lục 2 Công báo 1105+1106 tr.12/14 và hướng dẫn B01 Công báo 1103+1104. Files: accounting/{tt133-b09-inventory-cip,tt133-b09,report,regimes}, tài liệu và test.
- PASS 159 unit/integration, 3 ca Chromium có thay đổi, typecheck/Vite và Wrangler dry-run. Kiểm với tệp mô phỏng, chưa xác minh mẫu MISA/FAST nguyên bản. Không merge/deploy.

## TT99 B09 VII.3/VII.5: giá vốn và doanh thu tài chính
- Kiểm tổng giá vốn sau khoản ghi giảm với B02.11 và bảy nhóm doanh thu tài chính với B02.22, riêng từng năm. Không gộp lãi/lỗ thanh lý BĐSĐT, không tự tính lại chênh lệch tỷ giá.
- Căn cứ Công báo 1577+1578 tr.87–88 và 1579+1580 tr.91–92. PASS 160 unit/integration, ca Chromium mới và typecheck/Vite. CI [batch bố cục XLSX](https://github.com/duongtuanvu/excel/actions/runs/47755221587) đã PASS; các batch mới hơn có kiểm riêng.

## TT99 B09 VII.6/VII.10: kiểm chi phí tài chính và chi phí theo yếu tố
- Kiểm tổng chi phí tài chính ròng với B02.23, chi phí đi vay đã vào chi phí tài chính với B02.24. Không cộng chi phí đi vay lần hai, không đưa khoản vốn hóa vào số nguồn. VII.10 kiểm cộng năm yếu tố, không ép khớp tổng chi phí theo chức năng.
- Căn cứ Phụ lục IV Công báo 1577+1578 tr.88–91 và 1579+1580 tr.92–93. Files: accounting/{tt99-b09-expenses,tt99-b09,report,regimes}, tài liệu và test. PASS 161 unit/integration, 2 ca Chromium có thay đổi và typecheck/Vite.

## Chặn hiểu nhầm bản in TT99 nhập sổ là BCTC chính thức
- Giữ toàn bộ luồng nhập MISA, duyệt, bốn sheet và phép tính. Tệp in chỉ xuất sau khi hết lỗi đã kiểm và luôn ghi BẢN NHÁP trong tên tệp, trên bốn biểu và trong dải tiêu đề in lặp. Chặn mode final cũ ngay trong hàm tạo workbook. Bản có lỗi vẫn xuất được dạng nháp kiểm tra, kèm bảng lỗi và căn cứ.
- Bổ sung docs/accounting/b09-coverage.md, nêu rõ phần chưa được xác minh và giới hạn đối với tệp gốc MISA/FAST. PASS 162 unit/integration, Chromium xuất lại bộ TT99 nhập sổ (bốn sheet, nhãn, số tiền), build/typecheck, Wrangler dry-run. Full hồi quy chạy với cổng mặc định, timeout gốc; lượt thử khác cổng/timeout 5 giây có lỗi môi trường, không tính PASS.
- CI TT99 tài sản cố định và [TT133 tài sản cố định](https://github.com/duongtuanvu/excel/actions/runs/47755498850) đã qua build, unit, Chromium và WebKit; release bỏ qua. Không merge/deploy.

## Kiểm Excel theo bố cục mẫu in: cột, số thứ tự và công thức in kèm
- Nhận VND/VNĐ/Đồng Việt Nam, không tự quy đổi nghìn/triệu. Mẫu in có thể có đúng một dòng đánh số cột, số thứ tự trước tên và công thức in kèm. Chỉ nhận công thức khi mã và các hạng có dấu khớp quy tắc đã đăng ký; sai báo đúng ô, không tự sửa số. Mẫu KySheet chuẩn vẫn buộc đúng tên chỉ tiêu.
- Tham chiếu mẫu B02-DN Phụ lục IV Công báo 1577+1578 tr.45–46. File kiểm là fixture dựng theo bố cục, **không** phải tệp kết xuất gốc MISA/FAST. Các giới hạn về bố cục chưa biết và sổ gốc còn nguyên.
- PASS 163 unit/integration, 2 ca Chromium tập trung vào kiểm XLSX, typecheck/Vite và Wrangler dry-run. Không merge/deploy, không làm XML.

## Không bỏ sót dòng B01 có số khi nhóm sổ 131/331 chưa nạp
- Đối chiếu lấy cả nhóm sổ có dữ liệu và các chỉ tiêu B01 thuộc phạm vi đang có số. Nếu thiếu toàn bộ bên số dư, kỳ hạn hoặc kỳ tương ứng, trả NOT_VERIFIABLE và dẫn lại đúng ô/dòng B01. Phân biệt số 0 hoặc KPH có căn cứ với nhóm sổ bị thiếu. Áp dụng TT99 B01-DN và TT133 B01a/B01b; không tuyên bố đã đối chiếu cả sổ.
- PASS 164 unit/integration, hai ca Chromium đối chiếu 131/331 và typecheck/Vite. Hồi quy trước đó 66/66 Chromium đạt tại batch nhãn bản nháp. Files: accounting/{tt99-trade-books,regimes}, test logic và trình duyệt. Không merge/deploy.

## TT133 B09 V.11/V.12: số dư vay, nợ gốc thuê và dự phòng phải trả
- Lập/kiểm các dòng chính và tổng đầu/cuối năm. Không cộng lại phần “Trong đó” hoặc coi thiếu kỳ hạn như 0. Đối chiếu dự phòng phải trả với B01a.318 hoặc B01b.417 + .426; chưa đối chiếu tổng vay với B01 có thể chứa cả cổ phiếu ưu đãi phân loại nợ. Chưa kiểm cột tăng/giảm.
- PASS 165 unit/integration, ca Chromium kiểm dự phòng sai 1 VND và truy xuất ô nguồn, typecheck/Vite. Dữ liệu mô phỏng, chưa xác minh tệp gốc MISA/FAST.

## TT99 B09 V.25–V.26: dự phòng và số dư thuế hoãn lại
- Tách dự phòng ngắn/dài hạn với B01.322/.343. Đối chiếu số dư thuế hoãn lại sau khoản bù trừ đã được ghi nhận với B01.272/.342, kiểm hai phía dùng cùng trị số. Không tự xác định khoản được bù trừ, không suy diễn 0, không kiểm thay điều kiện kế toán thuế.
- PASS 166 unit/integration, 2 ca Chromium TT99/TT133, typecheck/Vite. Hai ca lệch 1 VND truy nguyên đúng số nguồn, không sửa số. Chưa merge/deploy.

## TT99 B09 V.16d/đ: lịch trả nợ thuê và số gốc/lãi quá hạn
- Kiểm tổng thanh toán theo từng dải thời hạn bằng gốc + lãi, không cộng thêm bên liên quan. Với số quá hạn, kiểm gốc và lãi riêng theo đầu/cuối năm. Các trường hợp khác của V.16 và phần giải trình chưa được kiểm.
- PASS 167 unit/integration, 3 Chromium gồm ca chênh 1 VND và dẫn về dòng nguồn, typecheck/Vite. Không merge/deploy.

## Đối chiếu độc lập số dư TK 352 với B01 TT99/TT133
- Thêm TK 352 bên Có vào mẫu TSV chi tiết, theo mã nghĩa vụ, kỳ hạn và thời điểm. Dùng B01-DN.322/.343, B01a-DNN.318 hoặc B01b-DNN.417/.426. B01a chỉ kết luận khi cả hai kỳ hạn có bằng chứng; với hai mẫu còn lại, dòng nhóm bị thiếu thì dẫn về ô báo cáo và ghi chưa xác minh.
- Tham chiếu Công báo TT99 1579+1580 tr.78–79/83, TT133 1103+1104 tr.20/30/32. Chỉ đọc TSV bóc tách, không tự phân loại kỳ hạn hoặc coi là đọc được tệp MISA/FAST gốc.
- PASS 168 unit/integration và 3 Chromium kiểm hồi quy 131/331 và TK 352, typecheck/Vite.

## Excel: nhận mã mẫu được in trong bảng, không bắt đổi tên sheet
- Chấp nhận sheet có tên khác nếu phần tiêu đề khai báo một mã Mẫu số thuộc đúng bộ đang kiểm. Vẫn dẫn về tên sheet và tọa độ gốc. Từ chối mã mâu thuẫn, hai sheet cùng một mẫu, hoặc đơn vị không phải đồng Việt Nam. Chấp nhận nhãn đơn vị ở bên phải như bố cục in.
- PASS 169 unit/integration, 3 ca Chromium XLSX, typecheck/Vite. Bộ kiểm dùng tệp mô phỏng cấu trúc; chưa xác minh theo tệp xuất trực tiếp MISA/FAST.

## TT99 B09 V.20/V.22: chi phí phải trả và doanh thu chờ phân bổ
- Đối chiếu B01 theo từng kỳ hạn và thời điểm; kiểm cộng chi phí phải trả. Không tự thêm khoản rủi ro hợp đồng vào doanh thu chờ phân bổ, không gộp kỳ hạn để che sai lệch.
- PASS 170 unit/integration, 3 ca Chromium, typecheck/Vite, build và Wrangler dry-run. Không merge/deploy.

## TT99 B09 V.5/V.14: tài sản thiếu và chi phí chờ phân bổ
- Đối chiếu giá trị tài sản thiếu chờ xử lý với B01.137, chi phí chờ phân bổ với B01.161/.271 theo kỳ hạn gốc. Không cộng cột số lượng hoặc bù trừ sai lệch giữa hai kỳ hạn.
- PASS 171 unit/integration, ca Chromium có hai lệch ngược chiều cùng tổng số, typecheck/Vite. Hồi quy Chromium toàn repo đang chạy tại batch này. Không merge/deploy.

## TT133 B09 V.10/V.13a: thuế còn phải nộp và vốn chủ sở hữu
- Đối chiếu số thuế tại ngày báo cáo với B01, tách khỏi chi phí trên B02 và tiền thực nộp. Kiểm các cột vốn chủ, đúng dấu, và đối chiếu cột gộp quỹ/lợi nhuận bằng cả hai mã B01 tương ứng. Không suy diễn số dư hay thay đổi số liệu đầu/cuối năm.
- PASS 172 unit/integration, 3 ca Chromium, typecheck/Vite. Không merge/deploy.

## Excel: kiểm phương pháp B03 và nhận tiêu đề nhóm không có dữ liệu
- Nếu file ghi rõ trực tiếp/gián tiếp, phương pháp phải khớp chế độ đã chọn. Chỉ bỏ qua nhãn nhóm in đúng mẫu khi cả dòng không có ô dữ liệu; nếu có số/mã cùng dòng thì báo đúng ô đó. Không thay số liệu hoặc tự chọn phương pháp.
- PASS 173 unit/integration, 3 Chromium gồm ca từ chối tệp B03 sai phương pháp, typecheck/Vite. Full hồi quy ở batch V.5/V.14 trước đó: 74/74 Chromium. Tệp gốc MISA/FAST vẫn chưa xác minh.

## TT99 B09 V.18/V.19a: cổ tức, lợi nhuận và thuế phải trả
- Đối chiếu số dư B01.313/.314/.333 ở cả đầu/cuối năm; kiểm cộng phần nghĩa vụ thuế ngắn/dài hạn. Không trộn phải thu, đã thanh toán, thuế hoãn lại hoặc chi phí thuế.
- PASS 174 unit/integration và 3 ca Chromium trọng điểm, typecheck/Vite. Hồi quy đầy đủ 74/74 Chromium đạt tại batch TT99 V.5/V.14 trước đó. Không merge/deploy.

### 2026-12-07 · TT99: đối chiếu BĐSĐT, súc vật trưởng thành và phải trả khác
- TT99 ruleset v22: đã bổ sung B09 V.12.2, V.13 và V.21. Kiểm B01.233–235, .240–242, .320/.338, giữ cột đầu/cuối năm và bằng chứng; tổn thất BĐSĐT chờ tăng giá không gộp vào hao mòn cho thuê. Chưa kiểm biến động, giải trình hay đầy đủ B09.
- Files: AccountingPanel, accounting/{regimes,report,tt99-b09,tt99-b09-property}, tài liệu chỉ tiêu và test. Căn cứ Công báo 1577+1578 tr.69–71, 75–76; 1579+1580 tr.70–71, 79–82.
- PASS: 175 unit/integration, 3 E2E Chromium liên quan, typecheck và build local. WebKit local không khởi chạy do thiếu thư viện hệ thống; kiểm qua CI, không báo PASS trước khi CI trả kết quả. Không merge/deploy; XML/HTKK để sau.

### 2026-12-07 · TT133: BĐSĐT và phải trả khác từ thuyết minh
- TT133 ruleset v22: V.6 kiểm giá trị còn lại gồm hao mòn chuyển nhóm/tổn thất của BĐSĐT chờ tăng giá, chỉ đối chiếu hao mòn đang cho thuê với B01; V.9c kiểm tổng phải trả khác với B01a và B01b, không đếm lại dòng con/nợ quá hạn. Chưa kiểm phát sinh hai bảng.
- Files: accounting/{regimes,report,tt133-b09,tt133-b09-property}, tài liệu và test. Đã đọc mẫu chính thức và hướng dẫn Công báo 1103+1104, 1105+1106.
- PASS: 176 unit/integration, typecheck/build local và 3 E2E Chromium liên quan. WebKit chờ CI. Tài liệu MISA công khai tìm được là hướng dẫn hoặc mẫu sổ, không phải tệp xuất BCTC gốc. Chưa merge/deploy.

### 2026-12-07 · TT58: lập và kiểm chỉ tiêu tiền từ sổ S2d XLSX
- TT58 ruleset v6: đọc sổ S2d-DNSN XLSX ghi rõ TT58, năm và VND; xác minh số đầu/cuối, thu/gửi, chi/rút và tổng chi tiết nếu có. Đọc trong Worker với giới hạn ZIP/XLSX, có dừng/timeout. Giữ vị trí ô, 0 có căn cứ và giá trị thập phân chính xác; từ chối dữ liệu không khớp. Mẫu tổng hợp XLSX tải ngay trong app.
- Dùng được ở luồng lập nháp và luồng kiểm B01.110; không coi đây là kiểm toàn bộ sổ hoặc hỗ trợ bất cứ XLSX xuất từ MISA/FAST. Mẫu thử tổng hợp dựa trên Công báo 323 tr.90–91, 96 và 108.
- Files: AccountingPanel, workbook-input, accounting/{regimes,report-xlsx-client,report-xlsx.worker,tt58-s2d-xlsx,tt58-excel}, docs, fixtures/tests. PASS 178 unit/integration, typecheck/build local; 5 kịch bản Chromium khác nhau (lập/kiểm S2d, sổ TSV, TT99, TT133). Cấu trúc thử là mẫu tổng hợp tự tạo, không phải tệp xuất gốc. Không merge/deploy.

### 2026-12-07 · TT99: đối chiếu đầu tư tài chính, phải thu khác, XDCB dở dang
- TT99 ruleset v23: B09 V.2a/b/c, V.4 và nguyên giá V.8b. Không dùng giá trị hợp lý thay giá gốc, không trộn dự phòng BCC ngắn hạn với dài hạn, loại tương đương tiền, đối chiếu phải thu khác trước dự phòng và kiểm tổng nguyên giá xây dựng. Chưa xác minh giá trị thu hồi, biến động hoặc thuyết minh điều kiện giao dịch.
- Files: AccountingPanel, accounting/{regimes,report,tt99-b09,tt99-b09-investments}, tài liệu và tests. Căn cứ Công báo 1577+1578 tr.57–64 và 1579+1580 tr.58–74. PASS 179 unit/integration, kiểm Chromium đầu tư/BCC và build local; build chuẩn và Wrangler dry-run PASS.

### 2026-12-07 · Kiểm phạm vi TT58 ngay tại engine và sửa in PDF
- Đóng đường lập nháp TT58 không có căn cứ ở lớp snapshot, kể cả gọi trực tiếp bỏ qua UI; yêu cầu đúng kỳ và trường hợp Điều 10. Bản nháp quản trị TT58 ghi chỉ dùng nội bộ trong Excel/PDF. Thêm mã số thuế và ba vai trò người ký tùy chọn vào cùng snapshot hai định dạng; không thực hiện ký số.
- Sửa lỗi đầu cột sticky che một phần dòng đầu khi in. Đã in PDF A4 3 trang từ Chromium, trích văn bản và mở ảnh render trang B01/B02 để kiểm dấu tiếng Việt, số 100, người ký và dòng đầu không bị che. Giữ nhãn BẢN NHÁP, không tuyên bố đạt mẫu nộp chính thức.
- PASS: 180 unit/integration, typecheck/build local, 4 E2E Chromium liên quan. Batch trước `04a1ed9`: 82/82 Chromium, build chuẩn và Wrangler dry-run PASS. Không merge/deploy.

### 2026-12-07 · TT133: kiểm số dư đầu/cuối và hai cột tăng/giảm B09
- Ruleset v23: đối chiếu V.5 nguyên giá/hao mòn của ba nhóm TSCĐ và V.11 khoản vay/nợ gốc thuê. Chỉ kiểm khi nhập biến động, từ chối nhập năm so sánh cho cột tăng/giảm, hiện NOT_VERIFIABLE khi thiếu số; giữ căn cứ bốn ô. Không cộng dòng Trong đó hoặc tự điền 0.
- Files: accounting/{core,regimes,report,report-xlsx,tt58-tsv,tt133-b09,tt133-b09-movements}, docs và tests. Căn cứ Công báo 1105+1106 tr.12–13, 15. PASS 181 unit/integration, typecheck/build local, 3 E2E Chromium liên quan; chưa merge/deploy. WebKit theo CI.

### 2026-12-07 · TT99: giá gốc sinh học và phép cộng thu nhập/chi phí khác
- Ruleset v24: V.12.1 đối chiếu riêng nhóm sinh học ngắn/dài hạn với B01 tại giá gốc. VII.7/VII.8 tính tổng nội bộ theo mẫu B09, không so trực tiếp tổng trước xử lý thanh lý TSCĐ với số lãi/lỗ trên B02. Không tự suy ra dự phòng hoặc giá có thể thu hồi.
- Files: AccountingPanel, accounting/{regimes,report,tt99-b09,tt99-b09-biology,tt99-b09-expenses}, tài liệu và kiểm thử. Nguồn Công báo 1577+1578 tr.68, 89–90 và 1579+1580 tr.63–64, 69–71, 93–94.
- PASS 182 unit/integration, typecheck/build local và 3 E2E Chromium liên quan. Chờ CI của commit này. Chưa nghiệm thu các phần B09 ngoài bảng phạm vi hoặc tệp xuất BCTC nguyên bản MISA/FAST. XML/HTKK để sau, không merge/deploy.

### 2026-12-07 · B09 TT99/TT133: diễn giải, đối chiếu và in bản nháp
- Thêm trình nhập và rà soát diễn giải theo mục của hai mẫu, có căn cứ Công báo và nguồn do đơn vị cung cấp. Không tự viết tuyên bố tuân thủ, không coi mục đã điền là PASS. Bản nháp Excel và PDF lấy nội dung từ cùng snapshot local; sửa nội dung phải kiểm tra lại. Bản in báo rõ các dòng tùy điều kiện chưa in và tóm tắt mã thiếu; Excel vẫn giữ chi tiết.
- TT99: V.15 tài sản khác; V.9–V.13 biến động tài sản; V.23.1a trái phiếu thường; V.27 số dư và chuyển động vốn góp; V.30a thuê hoạt động; V.31 tài sản/nghĩa vụ bị giới hạn; VII.9 chi phí bán hàng/quản lý; VIII.2–4 giao dịch phi tiền tệ và vay thực thu/thực trả.
- TT133: V.2 đầu tư và dự phòng; V.3c–đ phải thu khác/tài sản thiếu/nợ xấu (không tự xác nhận khả năng thu hồi); V.8 chi phí trả trước và khoản nộp thừa; V.10 biến động thuế; V.11 đối chiếu B01 nếu đủ số đã tách cổ phiếu ưu đãi phân loại là nợ.
- Nguồn: Công báo 1577+1578/1579+1580/1581+1582 (TT99) và 1103+1104/1105+1106 (TT133); chi tiết ở [bảng mapping](indicator-mapping.md) và [ma trận B09](b09-coverage.md).
- File: `AccountingPanel.tsx`, `B09NarrativePanel.tsx`, các mô-đun `*-b09-*.ts`, `report.ts`, `snapshot.ts`, `TT58DraftPrint.tsx`, `tt58-excel.ts`, bộ test unit/tích hợp và Playwright.
- Nghiệm thu còn mở: các bảng lặp theo từng đối tượng/tài sản/hợp đồng, ngưỡng chi tiết và kiểm chuyên môn bản diễn giải; một số chỉ tiêu không thể kết luận khi thiếu nguồn. Chưa có mẫu XLSX xuất trực tiếp MISA/FAST đã xác minh hay hồ sơ B09 vàng được rà soát độc lập. Không mở xuất chính thức. XML/HTKK để sau; không merge/deploy.
- PASS tại máy local: 188 unit/tích hợp, typecheck/build local, 3 Playwright Chromium theo luồng B09. PDF A4 của hồ sơ tổng hợp giữ mã V15.S = 100, diễn giải và căn cứ tiếng Việt ở dạng văn bản; thu gọn bản in từ 38 xuống 20 trang. CI Chromium/WebKit của commit này được theo dõi trên nhánh feature; mẫu MISA/FAST và nghiệm thu chuyên môn: UNVERIFIED.
