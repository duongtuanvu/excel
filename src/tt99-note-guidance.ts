import { regimeOf } from './bctc-regimes.ts';
import { noteOutlineHeadings } from './tt99-note-outline.ts';
import type { RegimeOptions } from './tt99-types.ts';

// Entry assistance for the annual going-concern B09 forms. Keep examples outside
// project.notes: guidance must never become a company's disclosure on export.
// Sources: Appendix IV B09-DN of TT99/2025 and Appendix 2 B09-DNN of TT133/2016.
type Item = { instruction: string; source: string };
type SectionGuide = {
  source: string;
  example: string;
  placeholder: string;
  notApplicable: string;
  items: readonly Item[];
};
const item = (instruction: string, source: string): Item => ({instruction, source});

const ownership = item('Ghi loại hình doanh nghiệp và đặc điểm sở hữu vốn thực tế; bổ sung thông tin chủ sở hữu nếu cần. Không suy ra loại hình từ tên viết tắt.', 'Giấy chứng nhận đăng ký doanh nghiệp, điều lệ và sổ thành viên/cổ đông.');
const sector = item('Nêu lĩnh vực hoạt động chính như thương mại, sản xuất, xây dựng hoặc dịch vụ.', 'Đăng ký doanh nghiệp và hoạt động thực tế trong kỳ.');
const industry = item('Mô tả sản phẩm, hàng hóa hoặc dịch vụ tạo doanh thu chính; nêu ngành nghề thực tế đang hoạt động.', 'Hợp đồng, hóa đơn và báo cáo doanh thu theo ngành.');
const cycle = item('Ghi thời gian của một chu kỳ sản xuất, kinh doanh thông thường; giải thích chu kỳ dài nếu có. Không mặc định mọi doanh nghiệp đều có cùng chu kỳ.', 'Quy trình sản xuất, hợp đồng và thời gian từ mua đầu vào đến thu tiền.');
const changes = item('Nêu thay đổi lớn trong năm và ảnh hưởng đến BCTC, ví dụ mở/đóng đơn vị, tái cơ cấu hoặc gián đoạn hoạt động.', 'Nghị quyết, quyết định và báo cáo hoạt động trong năm.');
const comparison = item('Nêu hai kỳ có so sánh được không. Nếu không, ghi nguyên nhân, kỳ bị ảnh hưởng và cách điều chỉnh hoặc phân loại lại số so sánh.', 'BCTC năm trước và bảng điều chỉnh số so sánh.');
const related = item('Liệt kê bên liên quan, mối quan hệ, loại giao dịch, giá trị giao dịch và số dư; đối chiếu các thông tin chưa trình bày ở mục khác.', 'Danh sách chủ sở hữu, người quản lý, đơn vị liên quan, hợp đồng và sổ công nợ.');
const commitments = item('Nêu bản chất, giá trị và điều kiện của bảo lãnh, cam kết và nghĩa vụ có thể phát sinh; trình bày cơ sở đánh giá nếu chưa xác định được số tiền.', 'Hợp đồng, thư bảo lãnh, hồ sơ tranh chấp và ý kiến bộ phận pháp chế.');
const subsequent = item('Rà soát sự kiện từ sau ngày kết thúc kỳ đến ngày phê duyệt BCTC; nêu bản chất, ảnh hưởng tài chính và việc xử lý trên báo cáo.', 'Biên bản họp, chứng từ sau kỳ và ngày phê duyệt BCTC.');
const extra = item('Bổ sung thông tin trọng yếu cần để hiểu báo cáo, nêu khoản mục liên quan và nguyên nhân. Tránh lặp lại các bảng đã trình bày.', 'Hồ sơ giải trình của kế toán và tài liệu liên quan đến từng khoản mục.');

const cash = item('Lập chi tiết tiền mặt, tiền gửi và các khoản tương đương tiền: cuối năm, đầu năm, tổng cộng và đơn vị tính. Nêu kỳ hạn, bản chất khoản tương đương tiền và các hạn chế liên quan.', 'Sổ quỹ, sổ tiền gửi, xác nhận ngân hàng và hợp đồng tiền gửi.');
const investments = item('Tách từng loại đầu tư; trình bày số đầu/cuối năm, giá gốc, dự phòng và thông tin định giá/thu hồi theo mẫu áp dụng. Nêu biến động và khoản trọng yếu.', 'Sổ đầu tư, hợp đồng, xác nhận lưu ký và hồ sơ dự phòng.');
const receivables = item('Chi tiết số phải thu, đối tượng, kỳ hạn và dự phòng đầu/cuối năm. Đối chiếu từng khách hàng trước khi cộng; tách khoản khách hàng trả trước.', 'Sổ chi tiết TK 131, xác nhận công nợ và bảng tuổi nợ.');
const otherReceivables = item('Tách cho vay, tạm ứng, phải thu nội bộ và khoản phải thu khác; nêu đối tượng, kỳ hạn, số dư và dự phòng đầu/cuối năm.', 'Sổ công nợ chi tiết, hợp đồng cho vay và bảng tạm ứng.');
const missingAssets = item('Nêu loại tài sản thiếu, giá trị, nguyên nhân và tình trạng xử lý tại đầu/cuối năm.', 'Biên bản kiểm kê, hồ sơ xác định trách nhiệm và quyết định xử lý.');
const badDebt = item('Nêu từng khoản quá hạn hoặc khó thu hồi, giá gốc, giá trị có thể thu hồi, dự phòng và biện pháp xử lý.', 'Bảng tuổi nợ, xác nhận công nợ và hồ sơ thu hồi/trích lập dự phòng.');
const inventory = item('Lập số đầu/cuối năm theo nhóm tồn kho, giá gốc và dự phòng; nêu hàng ứ đọng, kém phẩm chất hoặc thế chấp và hướng xử lý.', 'Bảng nhập xuất tồn, biên bản kiểm kê và bảng tính dự phòng.');
const fixedAssets = item('Theo từng nhóm tài sản, lập nguyên giá, hao mòn lũy kế và giá trị còn lại; thể hiện đầu năm, tăng, giảm, cuối năm. Giải thích tài sản thế chấp, đã khấu hao hết hoặc chờ thanh lý.', 'Sổ TSCĐ, bảng khấu hao, biên bản bàn giao và thanh lý.');
const property = item('Lập biến động bất động sản đầu tư theo loại: nguyên giá, hao mòn/tổn thất và giá trị còn lại; đầu năm, tăng, giảm, cuối năm. Nêu tài sản bảo đảm và giải trình liên quan.', 'Sổ BĐSĐT, hồ sơ sở hữu, cho thuê và bảng khấu hao.');
const construction = item('Chi tiết theo công trình/dự án, giá trị đầu/cuối năm, mua sắm, xây dựng hoặc sửa chữa lớn; nêu tiến độ và dự án chậm hoặc dừng.', 'Sổ chi tiết đầu tư xây dựng, hợp đồng và biên bản nghiệm thu.');
const allocation = item('Tách từng loại chi phí cần phân bổ, ngắn/dài hạn, giá trị đầu/cuối năm và phần phân bổ trong kỳ; giải thích khoản lớn.', 'Sổ chi tiết TK 242 và bảng phân bổ chi phí.');
const otherAssets = item('Tách các loại tài sản khác, số đầu/cuối năm và bản chất từng khoản; đối chiếu các mã B01 tương ứng.', 'Sổ chi tiết tài khoản tài sản và chứng từ gốc.');
const loans = item('Tách vay và nợ thuê tài chính theo đối tượng, kỳ hạn; ghi đầu năm, tăng, giảm, cuối năm, lãi suất, tài sản bảo đảm và khoản quá hạn nếu có.', 'Sổ vay, hợp đồng tín dụng/thuê tài chính và xác nhận bên cho vay.');
const suppliers = item('Lập số phải trả theo nhà cung cấp, ngắn/dài hạn và đầu/cuối năm; tách trả trước người bán và nợ quá hạn.', 'Sổ chi tiết TK 331, hợp đồng và xác nhận nhà cung cấp.');
const dividends = item('Nêu cổ tức/lợi nhuận đã quyết định chia, đã trả, còn phải trả và thời điểm dự kiến thanh toán.', 'Nghị quyết phân phối lợi nhuận, sổ phải trả và chứng từ chi.');
const taxes = item('Lập từng sắc thuế với đầu năm, phải nộp trong năm, đã nộp và cuối năm; tách khoản còn phải thu/được hoàn nếu có.', 'Sổ thuế, tờ khai/quyết toán, giấy nộp tiền và thông báo cơ quan thuế.');
const accruals = item('Chi tiết loại chi phí đã trích trước nhưng chưa thanh toán, đầu/cuối năm, cơ sở ước tính và khoản lớn.', 'Sổ chi tiết chi phí phải trả, hợp đồng và bảng tính trích trước.');
const otherPayables = item('Tách phải trả nội bộ, khoản theo lương và phải trả khác; ghi đối tượng, nội dung, số đầu/cuối năm và nợ quá hạn nếu có.', 'Sổ phải trả, bảng lương, bảng bảo hiểm và biên bản đối chiếu.');
const deferredRevenue = item('Nêu bản chất khoản nhận trước cần phân bổ, số đầu/cuối năm, phần đã ghi nhận trong kỳ và thời gian còn phân bổ.', 'Hợp đồng nhận tiền trước và bảng phân bổ doanh thu.');
const bonds = item('Chi tiết từng đợt phát hành, kỳ hạn, lãi suất, giá trị đầu/cuối năm và biến động; bổ sung điều khoản chuyển đổi nếu có.', 'Phương án phát hành, hợp đồng trái phiếu và bảng phân bổ lãi/chiết khấu.');
const provisions = item('Tách dự phòng bảo hành và dự phòng khác; ghi số dư, trích lập, sử dụng/hoàn nhập và căn cứ ước tính theo mẫu.', 'Sổ dự phòng, hợp đồng bảo hành và bảng tính nghĩa vụ dự kiến.');
const deferredTax = item('Chi tiết chênh lệch tạm thời, tài sản/nợ thuế hoãn lại, biến động và căn cứ ghi nhận. Phân biệt với thuế TNDN hiện hành.', 'Bảng tính thuế hoãn lại và bảng đối chiếu kế toán với thuế.');
const equity = item('Lập đầu năm, tăng, giảm, cuối năm cho từng thành phần vốn; giải thích góp vốn, phân phối lợi nhuận và các quỹ.', 'Sổ vốn, sổ thành viên/cổ đông, chứng từ góp vốn và nghị quyết phân phối.');
const offBalance = item('Chi tiết tài sản thuê, nhận giữ hộ/gia công, ngoại tệ nguyên tệ, nợ đã xử lý và khoản khác ngoài B01 theo mẫu.', 'Sổ theo dõi ngoài bảng, biên bản xác nhận và hợp đồng thuê/giữ hộ.');
const restrictedCash = item('Ghi loại tiền/tương đương tiền bị hạn chế sử dụng, giá trị, nguyên nhân và thời hạn hạn chế; nêu rõ thời điểm của số liệu.', 'Xác nhận ngân hàng, hợp đồng ký quỹ và quyết định phong tỏa.');

const revenue = item('Tách doanh thu hàng hóa, thành phẩm, dịch vụ và loại khác; ghi năm nay/năm trước, tổng cộng và giao dịch với bên liên quan nếu có.', 'Sổ doanh thu, bảng bán hàng, hóa đơn và hợp đồng.');
const deductions = item('Tách chiết khấu thương mại, giảm giá và hàng bán trả lại; ghi hai năm và đối chiếu phần giảm trừ trên B02.', 'Sổ giảm trừ doanh thu, hóa đơn điều chỉnh và hồ sơ trả hàng.');
const cost = item('Tách giá vốn hàng hóa, thành phẩm, dịch vụ và khoản khác; ghi hai năm, các khoản ghi giảm và đối chiếu B02.', 'Sổ giá vốn và bảng tính giá thành/giá xuất kho.');
const financeIncome = item('Tách lãi tiền gửi/cho vay, cổ tức, lãi tỷ giá và thu nhập đầu tư; ghi năm nay/năm trước, tổng cộng.', 'Sổ doanh thu tài chính, báo lãi ngân hàng và thông báo chia lợi nhuận.');
const financeCost = item('Tách lãi vay, lỗ tỷ giá, dự phòng đầu tư và chi phí khác; ghi hai năm và đối chiếu khoản lãi vay trên B02.', 'Sổ chi phí tài chính, bảng lãi vay và bảng đánh giá ngoại tệ.');
const otherIncome = item('Nêu từng loại thu nhập khác, giá trị hai năm và bản chất khoản trọng yếu.', 'Sổ thu nhập khác, hồ sơ thanh lý, bồi thường hoặc thu phạt.');
const otherCost = item('Nêu từng loại chi phí khác, giá trị hai năm và lý do phát sinh khoản trọng yếu.', 'Sổ chi phí khác và chứng từ/hồ sơ xử lý liên quan.');
const operatingCost = item('Phân tích chi phí theo nội dung thực tế như nhân viên, vật liệu, khấu hao và dịch vụ; ghi hai năm và đối chiếu B02.', 'Sổ chi phí, bảng lương, bảng phân bổ và khấu hao.');
const incomeTax = item('Lập cầu nối lợi nhuận kế toán với thu nhập tính thuế, các điều chỉnh, thuế suất thực tế áp dụng, miễn/giảm và chi phí thuế hai năm. Không mặc định một thuế suất cho mọi doanh nghiệp.', 'Bảng tính thuế TNDN, quyết toán và hồ sơ ưu đãi thuế; bảng thuế hoãn lại nếu thuộc chế độ áp dụng.');

const policy = {
  conversion: item('Nêu cách chuyển đổi BCTC sang VND nếu đồng tiền ghi sổ khác VND và ảnh hưởng của việc chuyển đổi.', 'Quyết định đồng tiền kế toán và bảng chuyển đổi BCTC.'),
  exchange: item('Ghi loại tỷ giá và nguồn tỷ giá dùng cho giao dịch, đánh giá cuối kỳ; giải thích cách áp dụng thực tế.', 'Quy chế kế toán, bảng tỷ giá và chứng từ ngoại tệ.'),
  cash: item('Nêu căn cứ phân loại tiền và tương đương tiền; giải thích cách xác định kỳ hạn và khả năng chuyển đổi của khoản được xếp vào tương đương tiền.', 'Chính sách kế toán và hợp đồng tiền gửi/đầu tư ngắn hạn.'),
  investment: item('Nêu cách phân loại, ghi nhận, xác định giá trị và dự phòng của từng loại đầu tư đang có.', 'Quy chế kế toán, danh mục đầu tư và hồ sơ định giá.'),
  receivable: item('Nêu nguyên tắc ghi nhận phải thu và cơ sở ước tính dự phòng nợ khó đòi theo hồ sơ thực tế.', 'Quy chế công nợ, bảng tuổi nợ và hồ sơ dự phòng.'),
  inventory: item('Ghi phương pháp tính giá xuất kho, phương pháp hạch toán tồn kho, cách xác định dự phòng và phân bổ chi phí có liên quan. Chọn đúng phương pháp đang dùng.', 'Quyết định chính sách kế toán, bảng nhập xuất tồn và tính giá thành.'),
  assets: item('Ghi nguyên tắc xác định nguyên giá, phương pháp khấu hao, thời gian sử dụng theo nhóm và cách xử lý tài sản thuê/BĐSĐT nếu có.', 'Quyết định khấu hao, hồ sơ TSCĐ và bảng khấu hao.'),
  liability: item('Nêu cách ghi nhận, phân loại và đánh giá nghĩa vụ phải trả thực tế; phân biệt các khoản trả trước.', 'Quy chế kế toán, hợp đồng và sổ phải trả.'),
  borrowing: item('Nêu khi nào ghi nhận lãi vay vào chi phí, khi nào vốn hóa và cách xác định phần vốn hóa.', 'Chính sách kế toán, hợp đồng vay và bảng tính chi phí đi vay.'),
  equity: item('Nêu cách ghi nhận vốn góp, các thành phần vốn khác, phân phối lợi nhuận và quỹ phù hợp loại hình doanh nghiệp.', 'Điều lệ, quy chế kế toán và nghị quyết chủ sở hữu.'),
  revenue: item('Mô tả điều kiện, thời điểm và cách đo lường doanh thu cho từng hoạt động thực tế; phân biệt tiền thu trước với doanh thu.', 'Chính sách doanh thu, hợp đồng và hồ sơ nghiệm thu/bàn giao.'),
  expense: item('Nêu căn cứ ghi nhận, tập hợp, phân bổ chi phí theo loại; trình bày ước tính có ảnh hưởng trọng yếu.', 'Quy chế kế toán, định mức và bảng phân bổ chi phí.'),
};

const companyGuide: SectionGuide = {
  source: 'Đăng ký doanh nghiệp, điều lệ, báo cáo hoạt động, hồ sơ nhân sự và BCTC năm trước.',
  placeholder: 'Ghi loại hình sở hữu, hoạt động chính, chu kỳ kinh doanh và các đặc điểm thực tế của doanh nghiệp. Xem hướng dẫn từng nội dung bên trên.',
  example: 'Hình thức sở hữu: công ty TNHH hai thành viên. Hoạt động chính: phân phối thiết bị văn phòng. Đây là doanh nghiệp giả định, cần thay bằng thông tin thực tế.',
  notApplicable: 'Loại hình sở hữu, hoạt động và khả năng so sánh vẫn cần mô tả. Chỉ ghi không có thay đổi/đơn vị liên quan sau khi kiểm tra hồ sơ.',
  items: [ownership, sector, industry, cycle, changes,
    item('Liệt kê công ty con, liên doanh, liên kết và đơn vị trực thuộc; nêu mối quan hệ và thông tin cần thiết theo mẫu.', 'Sơ đồ tổ chức, hồ sơ đầu tư và danh sách đơn vị thành viên.'),
    item('Ghi số người lao động cuối năm hoặc bình quân năm, kèm cách xác định và thời điểm thống kê.', 'Danh sách nhân sự, hợp đồng lao động và bảng lương.'),
    comparison, item('Bổ sung thông tin doanh nghiệp/chứng khoán có liên quan đến báo cáo theo yêu cầu áp dụng cho đơn vị.', 'Hồ sơ pháp lý và các nghĩa vụ công bố thông tin của doanh nghiệp.')],
};
const periodGuide: SectionGuide = {
  source: 'Quyết định kỳ kế toán, đồng tiền kế toán, sổ kế toán và BCTC năm trước.',
  placeholder: 'Ghi ngày bắt đầu, ngày kết thúc kỳ kế toán; đồng tiền ghi sổ và trình bày; thay đổi so với năm trước và ảnh hưởng nếu có.',
  example: 'Kỳ kế toán năm bắt đầu ngày 01/01/20xx, kết thúc ngày 31/12/20xx. Đơn vị tiền tệ sử dụng trong kế toán: Đồng Việt Nam (VND). Thay ngày và đồng tiền theo hồ sơ.',
  notApplicable: 'Mục này luôn cần kỳ kế toán và đồng tiền thực tế. Không ghi chung là không phát sinh.',
  items: [item('Ghi đủ ngày bắt đầu và kết thúc, khớp kỳ đang lập báo cáo. Giải thích kỳ đầu tiên, kỳ ngắn hoặc thay đổi kỳ nếu có.', 'Đăng ký/quyết định kỳ kế toán và sổ đã khóa kỳ.'),
    item('Ghi đồng tiền sử dụng trong kế toán; nêu đồng tiền trình bày nếu khác. Giải trình lý do, ảnh hưởng nếu thay đổi so với năm trước.', 'Quyết định đồng tiền kế toán và BCTC năm trước.')],
};
const standardsGuide: SectionGuide = {
  source: 'Quyết định áp dụng chế độ kế toán, chính sách của doanh nghiệp và hồ sơ rà soát BCTC.',
  placeholder: 'Ghi tên, số hiệu chế độ kế toán thực tế áp dụng; sau đó trình bày kết quả rà soát việc tuân thủ chuẩn mực và chế độ.',
  example: 'Chế độ kế toán áp dụng: Thông tư 99/2025/TT-BTC. Phần tuyên bố tuân thủ cần người lập và người phụ trách kế toán xác nhận theo hồ sơ thực tế.',
  notApplicable: 'Không dùng không phát sinh cho chế độ áp dụng. Chỉ tuyên bố tuân thủ sau khi rà soát; chọn thông tư trên màn hình chưa đủ căn cứ.',
  items: [item('Ghi rõ thông tư/chế độ áp dụng thực tế và thay đổi chế độ so với kỳ trước nếu có.', 'Quyết định áp dụng chế độ kế toán và hồ sơ chuyển đổi.'),
    item('Trình bày tuyên bố của doanh nghiệp về tuân thủ chuẩn mực và chế độ, phù hợp kết quả rà soát và các vấn đề cần giải trình.', 'Hồ sơ rà soát của người lập, kế toán trưởng/người phụ trách kế toán.')],
};
const policyGuide: SectionGuide = {
  source: 'Quy chế kế toán, quyết định chính sách, bảng khấu hao, bảng tính giá kho, hợp đồng và bảng tính thuế.',
  placeholder: 'Mô tả chính sách đang áp dụng cho từng khoản mục có liên quan: phương pháp, thời điểm ghi nhận, cách tính và ước tính. Không chỉ nhập số dư.',
  example: 'Ví dụ nếu đúng hồ sơ: hàng tồn kho được hạch toán theo phương pháp kê khai thường xuyên; giá xuất kho tính theo bình quân gia quyền cuối kỳ. Cần bổ sung các chính sách khác áp dụng tại đơn vị.',
  notApplicable: 'Với chính sách không liên quan đến hoạt động/tài sản của đơn vị, nêu không áp dụng và lý do. Không chọn phương pháp theo ví dụ nếu doanh nghiệp dùng phương pháp khác.',
  items: [policy.conversion, policy.exchange,
    item('Nêu cách xác định lãi suất hiệu lực và dòng tiền dùng để chiết khấu cho khoản mục áp dụng.', 'Hợp đồng công cụ tài chính và bảng tính lãi suất thực tế.'),
    policy.cash, policy.investment, policy.receivable, policy.inventory, policy.assets,
    item('Nêu cách ghi nhận, xác định giá trị và xử lý chi phí/tổn thất của tài sản sinh học đang có.', 'Chính sách kế toán, hồ sơ chăn nuôi/trồng trọt và bảng định giá.'),
    item('Nêu cách ghi nhận tài sản, nghĩa vụ, doanh thu và phân chia kết quả theo từng dạng hợp đồng hợp tác.', 'Hợp đồng BCC và bảng phân chia kết quả.'),
    item('Nêu loại chi phí, cơ sở, thời gian và phương pháp phân bổ cho các kỳ hưởng lợi.', 'Quyết định phân bổ và bảng phân bổ chi phí.'),
    policy.liability,
    item('Nêu thời điểm ghi nhận nghĩa vụ trả cổ tức/lợi nhuận và căn cứ xác định số phải trả.', 'Nghị quyết phân phối và quy chế kế toán.'),
    item('Nêu điều kiện ghi nhận chi phí phải trả và cách ước tính khoản chưa có hóa đơn/quyết toán.', 'Hợp đồng và bảng tính chi phí trích trước.'),
    item('Nêu điều kiện ghi nhận khoản chờ phân bổ và cách phân bổ thành doanh thu qua các kỳ.', 'Hợp đồng nhận trước và bảng phân bổ doanh thu.'),
    item('Nêu nghĩa vụ làm phát sinh dự phòng, căn cứ ước tính, thời điểm ghi nhận và hoàn nhập.', 'Hợp đồng, hồ sơ bảo hành/tranh chấp và bảng tính dự phòng.'),
    item('Nêu cách xác định chênh lệch tạm thời và điều kiện ghi nhận tài sản/nợ thuế hoãn lại.', 'Chính sách kế toán thuế và bảng tính thuế hoãn lại.'),
    item('Nêu cách ghi nhận gốc vay, chi phí liên quan, nợ thuê và phân loại kỳ hạn.', 'Hợp đồng vay/thuê và quy chế kế toán.'),
    policy.borrowing,
    item('Nêu cách tách và ghi nhận các cấu phần nợ/vốn, phân bổ chi phí và xử lý khi chuyển đổi.', 'Điều khoản trái phiếu chuyển đổi và bảng tính phân bổ.'),
    policy.equity, policy.revenue,
    item('Nêu điều kiện ghi nhận chiết khấu, giảm giá, trả lại và kỳ ghi giảm doanh thu.', 'Chính sách bán hàng, hợp đồng và chứng từ điều chỉnh.'),
    item('Nêu cơ sở xác định giá vốn, phân bổ giá thành và xử lý các khoản giảm giá vốn.', 'Chính sách tính giá, bảng giá thành và sổ giá vốn.'),
    item('Nêu cách ghi nhận lãi vay, chênh lệch tỷ giá, tổn thất đầu tư và chi phí tài chính khác.', 'Quy chế kế toán, hợp đồng vay và bảng đánh giá đầu tư/ngoại tệ.'),
    policy.expense,
    item('Nêu thời điểm ghi giảm tài sản và cách xác định thu nhập, chi phí, lãi/lỗ khi bán hoặc thanh lý.', 'Quy trình thanh lý, hợp đồng bán và biên bản bàn giao.'),
    item('Nêu cách xác định chi phí thuế hiện hành/hoãn lại và ưu đãi hoặc nghĩa vụ bổ sung có liên quan.', 'Chính sách thuế và hồ sơ xác định thuế của doanh nghiệp.'),
    item('Mô tả chính sách và ước tính trọng yếu khác thực tế áp dụng, cùng thay đổi và ảnh hưởng trong kỳ.', 'Quyết định chính sách và bảng tính ước tính có liên quan.')],
};
const balanceGuide: SectionGuide = {
  source: 'Sổ chi tiết, biên bản kiểm kê, xác nhận công nợ, bảng TSCĐ, sổ thuế và BCTC năm trước.',
  placeholder: 'Lập các bảng chi tiết áp dụng: khoản mục, cuối năm, đầu năm, đơn vị tính. Với tài sản/vốn có biến động, bổ sung đầu năm, tăng, giảm, cuối năm và giải trình.',
  example: 'Đơn vị: VND\nKhoản mục\tCuối năm\tĐầu năm\nTiền mặt\t20.000.000\t15.000.000\nTiền gửi không kỳ hạn\t80.000.000\t65.000.000\nCộng\t100.000.000\t80.000.000\nĐây chỉ là ví dụ bảng tiền của doanh nghiệp giả định.',
  notApplicable: 'Số cuối năm bằng 0 chưa đủ kết luận không phát sinh: kiểm tra cả đầu năm, tăng/giảm và nghĩa vụ cần trình bày. Nêu rõ khoản nào không có theo hồ sơ.',
  items: [cash, investments, receivables, otherReceivables, missingAssets, badDebt, inventory, construction,
    fixedAssets, fixedAssets, fixedAssets,
    item('Chi tiết từng nhóm tài sản sinh học, số đầu/cuối năm và biến động; nêu cơ sở xác định giá trị và giải trình thay đổi.', 'Sổ tài sản sinh học, kiểm kê và hồ sơ xác định giá trị.'),
    property, allocation, otherAssets, loans, suppliers, dividends, taxes, accruals, otherPayables, deferredRevenue,
    bonds, item('Nêu loại cổ phiếu ưu đãi được phân loại là nợ, điều khoản hoàn trả/cổ tức và giá trị đầu/cuối năm.', 'Điều lệ, phương án phát hành và hợp đồng liên quan.'),
    provisions, deferredTax, equity,
    item('Nêu tài sản được đánh giá lại, căn cứ, giá trị thay đổi và cách ghi nhận chênh lệch.', 'Biên bản đánh giá lại, quyết định và sổ tài sản/vốn.'),
    item('Giải thích nguồn hình thành, số đầu/cuối năm và xử lý chênh lệch tỷ giá trong vốn.', 'Bảng chuyển đổi/đánh giá ngoại tệ và sổ chênh lệch tỷ giá.'),
    offBalance,
    item('Nêu tài sản thuộc bên khác mà đơn vị nắm giữ, hạn chế sử dụng và nghĩa vụ phải thực hiện.', 'Hợp đồng giữ hộ, bảo đảm và biên bản xác nhận với chủ tài sản.'), extra],
};
const incomeGuide: SectionGuide = {
  source: 'Sổ doanh thu/chi phí, bảng giá thành, bảng lương, khấu hao và hồ sơ thuế TNDN của hai năm.',
  placeholder: 'Phân tích từng nhóm doanh thu, chi phí, giá vốn và thuế: năm nay, năm trước, tổng cộng, đơn vị tính. Đối chiếu tổng với B02 và giải thích khoản trọng yếu.',
  example: 'Đơn vị: VND\nDoanh thu\tNăm nay\tNăm trước\nBán hàng hóa\t120.000.000\t100.000.000\nCung cấp dịch vụ\t30.000.000\t20.000.000\nCộng\t150.000.000\t120.000.000\nSố liệu chỉ để minh họa cách chia nhóm.',
  notApplicable: 'Kiểm tra cả năm nay và năm trước trước khi ghi không phát sinh; phân biệt không có giao dịch với đã phát sinh nhưng được bù trừ.',
  items: [revenue, deductions, cost,
    item('Tách doanh thu bán/thanh lý BĐSĐT, giá trị còn lại, chi phí liên quan và lãi/lỗ của hai năm.', 'Hợp đồng bán, biên bản thanh lý và sổ BĐSĐT.'),
    financeIncome, financeCost, otherIncome, otherCost, operatingCost,
    item('Tổng hợp nguyên liệu, nhân công, khấu hao, dịch vụ mua ngoài và chi phí bằng tiền khác theo hai năm; kiểm tra trùng khi tổng hợp.', 'Bảng tập hợp chi phí theo yếu tố và các bảng phân bổ.'), incomeTax],
};
const cashGuide: SectionGuide = {
  source: 'Sổ tiền, sao kê, hợp đồng vay/thuê, hồ sơ giao dịch phi tiền tệ và mua/bán công ty con.',
  placeholder: 'Ghi khoản tiền bị hạn chế sử dụng, giao dịch không qua tiền và chi tiết vay/trả gốc; trình bày giá trị, kỳ, lý do và đối chiếu B03.',
  example: 'Giao dịch phi tiền tệ (minh họa): nhận TSCĐ thuê tài chính trị giá 200.000.000 VND, chưa thanh toán bằng tiền khi ghi nhận. Cần đối chiếu hợp đồng và số liệu thực tế.',
  notApplicable: 'Chỉ ghi từng nội dung không phát sinh sau khi kiểm tra sao kê, hợp đồng và giao dịch không đi qua tài khoản tiền.',
  items: [restrictedCash,
    item('Liệt kê mua tài sản bằng nhận nợ/thuê tài chính, chuyển nợ thành vốn và giao dịch đầu tư/tài chính khác không dùng tiền; ghi giá trị.', 'Hợp đồng, chứng từ ghi sổ và biên bản chuyển đổi nợ/vốn.'),
    item('Chi tiết tiền vay thực nhận trong kỳ; phân biệt tiền ngân hàng giải ngân trực tiếp cho bên khác và điều chỉnh không qua tiền.', 'Sao kê, khế ước nhận nợ và bảng đối chiếu vay.'),
    item('Chi tiết tiền thực trả gốc vay, tách lãi vay và khoản giảm nợ không dùng tiền.', 'Sao kê, lịch trả nợ và bảng đối chiếu dư nợ.'),
    item('Nêu tiền mua/bán công ty con, tiền có tại đơn vị được mua/bán và luồng tiền thuần liên quan theo mẫu.', 'Hợp đồng mua/bán, biên bản bàn giao và hồ sơ xác định tiền của đơn vị.')],
};
const otherGuide: SectionGuide = {
  source: 'Hợp đồng, bảo lãnh, biên bản họp, danh sách bên liên quan, hồ sơ sau kỳ và kế hoạch hoạt động.',
  placeholder: 'Ghi cam kết/nợ tiềm tàng, sự kiện sau kỳ, bên liên quan và các thông tin trọng yếu khác. Nêu bản chất, đối tượng, giá trị hoặc lý do chưa ước tính được.',
  example: 'Ví dụ cách nêu một cam kết: hợp đồng mua thiết bị đã ký, giá trị còn phải thực hiện 300.000.000 VND, dự kiến thanh toán kỳ sau. Chỉ dùng khi có hợp đồng và số liệu phù hợp.',
  notApplicable: 'Kiểm tra cả sự kiện sau kỳ và các nghĩa vụ ngoài sổ trước khi kết luận không có; không suy ra chỉ từ số dư bằng 0.',
  items: [commitments, subsequent, related,
    item('Trình bày thông tin hoạt động theo bộ phận nếu thuộc yêu cầu áp dụng; nêu cách phân chia và số liệu liên quan.', 'Báo cáo quản trị theo ngành/địa bàn và bảng phân bổ.'), comparison,
    item('Trình bày đánh giá khả năng duy trì hoạt động, yếu tố không chắc chắn trọng yếu và kế hoạch xử lý.', 'Kế hoạch dòng tiền, kế hoạch kinh doanh và hồ sơ đánh giá của ban lãnh đạo.'),
    item('Nêu giả định và ước tính có rủi ro làm thay đổi trọng yếu số liệu, cơ sở tính và ảnh hưởng.', 'Bảng dự phòng, định giá, khấu hao và hồ sơ ước tính.'), extra],
};
const tt99: Record<string, SectionGuide> = {
  I: companyGuide, II: periodGuide, III: standardsGuide, IV: policyGuide, V: balanceGuide,
  VII: incomeGuide, VIII: cashGuide, IX: otherGuide,
  X: {
    source: 'Mẫu BCTC ban hành, mẫu doanh nghiệp sử dụng và quyết định sửa đổi/bổ sung nếu có.',
    placeholder: 'Nêu chỉ tiêu hoặc biểu mẫu đã sửa/bổ sung, nội dung, lý do và căn cứ. Nếu giữ nguyên mẫu, ghi rõ kết quả đối chiếu.',
    example: 'Nếu đã kiểm tra và đúng thực tế: Doanh nghiệp sử dụng biểu mẫu ban hành, không sửa đổi hoặc bổ sung chỉ tiêu trong kỳ.',
    notApplicable: 'Chỉ xác nhận không sửa đổi/bổ sung sau khi so mẫu doanh nghiệp dùng với mẫu áp dụng.',
    items: [item('Ghi tên chỉ tiêu, nội dung trước/sau thay đổi, lý do và căn cứ; nếu không có thay đổi, nêu rõ đã đối chiếu và dùng mẫu ban hành.', 'Mẫu chính thức, mẫu đang lập và quyết định nội bộ.')],
  },
};
const tt133: Record<string, SectionGuide> = {
  I: {...companyGuide, items:[ownership, sector, industry, cycle, changes, comparison]},
  II: periodGuide,
  III: {...standardsGuide, example:'Chế độ kế toán áp dụng: Thông tư 133/2016/TT-BTC. Cần bổ sung tuyên bố tuân thủ dựa trên hồ sơ rà soát thực tế.'},
  IV: {...policyGuide, items:[
    item('Nêu tỷ giá giao dịch, tỷ giá đánh giá cuối kỳ và cách chuyển đổi BCTC sang VND nếu ghi sổ bằng ngoại tệ.', 'Quy chế kế toán, bảng tỷ giá và bảng chuyển đổi BCTC.'),
    policy.cash, policy.investment, policy.receivable, policy.inventory, policy.assets, policy.liability,
    policy.borrowing, policy.equity, policy.revenue, policy.expense]},
  V: {...balanceGuide, items:[cash, investments,
    item('Tách phải thu khách hàng, trả trước người bán, cho vay, tạm ứng và phải thu khác; bổ sung tài sản thiếu, nợ xấu, bên liên quan và số đầu/cuối năm.', 'Sổ công nợ, xác nhận đối tượng, kiểm kê và bảng tuổi nợ.'),
    inventory, fixedAssets, property, construction,
    item('Chi tiết chi phí trả trước ngắn/dài hạn và khoản phải thu Nhà nước, số đầu/cuối năm.', 'Bảng phân bổ chi phí trả trước và hồ sơ phải thu Nhà nước.'),
    item('Tách phải trả người bán, người mua trả trước, chi phí phải trả và phải trả khác; nêu bên liên quan, nợ quá hạn và số đầu/cuối năm.', 'Sổ công nợ, xác nhận đối tượng và bảng tuổi nợ phải trả.'),
    taxes, loans, provisions, equity, offBalance, related, extra]},
  VI: {...incomeGuide, items:[revenue, deductions, cost, financeIncome, financeCost, operatingCost, otherIncome, otherCost,
    {...incomeTax, source:'Bảng tính thuế TNDN hiện hành, quyết toán và hồ sơ ưu đãi thuế.'}]},
  VII: {
    source: 'Xác nhận ngân hàng, hồ sơ ký quỹ/phong tỏa và hợp đồng hạn chế sử dụng tiền.',
    placeholder: 'Nêu giá trị tiền và tương đương tiền bị hạn chế sử dụng; loại tiền, thời điểm và lý do hạn chế. Kiểm tra mục này kể cả khi không chọn lập B03-DNN.',
    example: 'Khoản ký quỹ bảo lãnh 50.000.000 VND tại cuối năm, bị hạn chế rút theo hợp đồng đến khi hoàn thành nghĩa vụ. Số liệu và điều kiện chỉ minh họa.',
    notApplicable: 'Chỉ ghi không có tiền bị hạn chế sử dụng khi đã kiểm tra xác nhận ngân hàng và hợp đồng liên quan.',
    items:[restrictedCash, item('Giải thích căn cứ và thời gian bị hạn chế, điều kiện giải tỏa và nghĩa vụ được bảo đảm.', 'Hợp đồng ký quỹ/bảo lãnh và xác nhận ngân hàng.')],
  },
  VIII: {...otherGuide, placeholder:'Ghi cam kết/nợ tiềm tàng, sự kiện sau kỳ và thông tin khác cần thiết. Nêu bản chất, giá trị và ảnh hưởng; thông tin bên liên quan trình bày tại mục V.15.',
    items:[commitments, subsequent, extra]},
};

export function noteGuidance(id: string, options: RegimeOptions = {}) {
  const regime = regimeOf(options);
  const guide = (regime === 'TT99' ? tt99 : regime === 'TT133' ? tt133 : {})[id];
  if (!guide) return undefined;
  return {...guide, items:guide.items.map((entry,index) => ({...entry, label:noteOutlineHeadings(id, options)[index]}))};
}
