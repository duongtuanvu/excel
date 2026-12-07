import { b09Reference } from './b09-extra.ts';
import type { Issue,LegalReference } from './core.ts';

export type B09Regime='TT99'|'TT133';
export type NarrativeEntry={state:'disclosed'|'not-applicable'; text:string; source:string};
export type B09Narratives=Readonly<Record<string,NarrativeEntry|undefined>>;
export type NarrativeDefinition={
  id:string; label:string; prompt:string; required:boolean; reference:LegalReference;
};
type Field=readonly [id:string,label:string,page:number,prompt:string,required?:true];

const common=(p:number,comparable:string):readonly Field[]=>[
  ['I.1','Hình thức sở hữu vốn',p,'Ghi hình thức sở hữu vốn tại kỳ báo cáo.',true],
  ['I.2','Lĩnh vực kinh doanh',p,'Ghi lĩnh vực kinh doanh thực tế.',true],
  ['I.3','Ngành nghề kinh doanh',p,'Ghi các hoạt động kinh doanh chính.',true],
  ['I.4','Chu kỳ kinh doanh thông thường',p,'Nêu độ dài hoặc đặc điểm của chu kỳ kinh doanh.',true],
  ['I.5','Đặc điểm ảnh hưởng đến BCTC',p,'Nêu các hoạt động trong kỳ có ảnh hưởng đến BCTC hoặc căn cứ không áp dụng.'],
  [comparable,'Khả năng so sánh',p,'Cho biết thông tin có so sánh được hay không; nếu không, giải thích lý do.',true],
];
const tt99Fields:readonly Field[]=[
  ...common(53,'I.8').slice(0,-1),
  ['I.6','Cấu trúc doanh nghiệp',53,'Liệt kê công ty con, liên doanh, liên kết và đơn vị trực thuộc nếu có.'],
  ['I.7','Số lượng lao động',53,'Nêu số cuối niên độ hoặc bình quân, xác định rõ cơ sở.',true],
  common(53,'I.8').at(-1)!,
  ['I.9','Thông tin theo pháp luật liên quan',53,'Ghi các yêu cầu riêng theo pháp luật doanh nghiệp, chứng khoán hoặc quy định áp dụng.'],
  ['II.2','Đồng tiền ghi sổ',54,'Nêu đồng tiền ghi sổ; nếu thay đổi, ghi lý do và ảnh hưởng. Đơn vị trình bày không thay thế cho nội dung này.',true],
  ['III.1','Chế độ kế toán áp dụng',54,'Ghi chế độ thực tế đã áp dụng và phạm vi.',true],
  ['III.2','Tuyên bố tuân thủ',54,'Ghi tuyên bố của đơn vị sau khi tự xem xét; KySheet không tạo hay xác nhận tuyên bố thay đơn vị.',true],
  ...([
    ['Chuyển đổi BCTC ngoại tệ','Nêu cơ sở chuyển đổi và ảnh hưởng.'],
    ['Tỷ giá hối đoái','Nêu tỷ giá giao dịch và đánh giá lại, tỷ giá chéo hoặc giá vàng tiền tệ nếu phát sinh.'],
    ['Lãi suất thực tế','Nêu cách xác định lãi suất hiệu lực.'],
    ['Tiền và tương đương tiền','Nêu nguyên tắc phân loại và ghi nhận.'],
    ['Đầu tư tài chính','Phân biệt chứng khoán kinh doanh, đầu tư đến đáo hạn, vào công ty con/liên kết/liên doanh và đầu tư khác.'],
    ['Nợ phải thu','Nêu chính sách và cơ sở ước tính dự phòng khó đòi.'],
    ['Hàng tồn kho','Nêu phương pháp tính giá, hạch toán, dự phòng, phân bổ và hợp đồng rủi ro lớn nếu có.'],
    ['TSCĐ, thuê tài chính và BĐSĐT','Nêu nguyên tắc ghi nhận, phân loại và khấu hao.'],
    ['Tài sản sinh học','Nêu nguyên tắc ghi nhận và đo lường.'],
    ['Hợp đồng hợp tác kinh doanh','Nêu cách kế toán từng loại BCC phát sinh.'],
    ['Chi phí chờ phân bổ','Nêu cách ghi nhận và phân bổ.'],
    ['Phải trả người bán','Nêu nguyên tắc kế toán.'],
    ['Cổ tức và lợi nhuận phải trả','Nêu nguyên tắc kế toán.'],
    ['Chi phí phải trả','Nêu căn cứ và phương pháp ghi nhận.'],
    ['Doanh thu chờ phân bổ','Nêu cách ghi nhận và phân bổ.'],
    ['Dự phòng phải trả','Nêu nguyên tắc ghi nhận và ước tính.'],
    ['Thuế TNDN hoãn lại','Nêu nguyên tắc ghi nhận và bù trừ nếu có.'],
    ['Vay và nợ thuê tài chính','Nêu nguyên tắc ghi nhận và phân loại.'],
    ['Chi phí đi vay','Nêu chính sách ghi nhận và vốn hóa.'],
    ['Trái phiếu chuyển đổi','Nêu nguyên tắc ghi nhận.'],
    ['Vốn chủ sở hữu','Nêu chính sách về vốn góp, thặng dư, quyền chọn, đánh giá lại, tỷ giá và lợi nhuận chưa phân phối.'],
    ['Doanh thu và thu nhập khác','Nêu chính sách theo từng nhóm bán hàng, dịch vụ, xây dựng, bất động sản, tài chính và thu nhập khác nếu phát sinh.'],
    ['Các khoản giảm trừ doanh thu','Nêu nguyên tắc ghi nhận.'],
    ['Giá vốn hàng bán','Nêu nguyên tắc ghi nhận.'],
    ['Chi phí tài chính','Nêu nguyên tắc ghi nhận.'],
    ['Chi phí bán hàng và quản lý','Nêu nguyên tắc ghi nhận.'],
    ['Bán, thanh lý TSCĐ và BĐSĐT','Nêu nguyên tắc ghi nhận và trình bày.'],
    ['Thuế TNDN','Nêu phương pháp ghi nhận hiện hành, bổ sung nếu có, và hoãn lại.'],
    ['Chính sách khác','Nêu các phương pháp có liên quan chưa liệt kê.'],
  ] as const).map(([label,prompt],i):Field=>['IV.'+(i+1),label,i<5?54:i<21?55:56,prompt]),
  ['V.1','Chi tiết tiền và tương đương tiền',57,'Thuyết minh chi tiết tiền gửi theo ngân hàng hoặc khoản tương đương tiền khi đạt ngưỡng 10% theo mẫu.'],
  ['V.2','Thông tin đầu tư tài chính',57,'Nêu giá trị hợp lý/giá trị thu hồi, kỳ hạn, giao dịch trọng yếu và căn cứ hoặc lý do không xác định được.'],
  ['V.3','Phải thu khách hàng: chi tiết và dự phòng',59,'Tách nhóm kỳ hạn, bên liên quan, khoản đạt ngưỡng 10%, lý do lập thêm hoặc hoàn nhập dự phòng.'],
  ['V.4','Phải thu khác: chi tiết và BCC',60,'Nêu giá trị dự phòng, tạm ứng, đặt cọc, kỳ hạn, khoản trọng yếu và hợp đồng BCC.'],
  ['V.5','Tài sản thiếu chờ xử lý: giải trình',62,'Nêu số lượng, thời hạn làm rõ nguyên nhân và tình trạng xử lý các khoản kỳ trước.'],
  ['V.6','Nợ xấu',62,'Nêu giá trị từng khoản, phần có thể thu hồi và căn cứ theo bảng, không dùng số dự phòng làm tổng nợ xấu.'],
  ['V.7','Hàng tồn kho: bổ sung',63,'Ghi phân bổ vật liệu, hàng ứ đọng, tài sản bảo đảm và lý do thay đổi dự phòng.'],
  ['V.8','Tài sản dở dang dài hạn',63,'Ghi theo công trình/khoản mục, nguyên giá và giá trị có thể thu hồi; giải trình các khoản trọng yếu.'],
  ['V.9','TSCĐ hữu hình: chi tiết',65,'Nêu tài sản thế chấp, còn sử dụng sau khi khấu hao hết, thanh lý hoặc cam kết và các tài sản đạt ngưỡng theo mẫu.'],
  ['V.10','TSCĐ vô hình: chi tiết',66,'Nêu tài sản trọng yếu, đặt bảo đảm, thay đổi phương pháp khấu hao, tài sản khấu hao hết còn sử dụng.'],
  ['V.11','TSCĐ thuê tài chính: chi tiết',67,'Ghi tiền thuê phát sinh thêm, căn cứ xác định, quyền gia hạn/mua, tài sản trọng yếu.'],
  ['V.12','Tài sản sinh học: chi tiết',68,'Nêu giá trị thu hồi, dự phòng, phân loại, phương pháp phân bổ, khấu hao, tài sản bảo đảm và cam kết.'],
  ['V.13','Bất động sản đầu tư: chi tiết',71,'Ghi chi tiết biến động theo loại, tài sản dùng bảo đảm, còn dùng sau khi khấu hao hết và tài sản trọng yếu.'],
  ['V.14','Chi phí chờ phân bổ: chi tiết',71,'Thuyết minh theo nội dung chi và kỳ hạn.'],
  ['V.15','Tài sản khác: chi tiết',71,'Nêu từng khoản mục theo kỳ hạn. Không bao gồm khoản đã trình bày ở dòng riêng.'],
  ['V.16','Vay và thuê tài chính: giải trình',72,'Đối tượng, thời hạn, tài sản bảo đảm, các bên liên quan và nợ quá hạn nếu phát sinh.'],
  ['V.17','Phải trả người bán: chi tiết',73,'Nêu nhóm kỳ hạn, đối tượng trọng yếu và số bên liên quan.'],
  ['V.18','Cổ tức và lợi nhuận phải trả: giải trình',74,'Nêu khoản đã công bố nhưng chưa thanh toán theo chủ sở hữu.'],
  ['V.19','Thuế và các khoản phải nộp Nhà nước: giải trình',74,'Ghi số phải nộp, thực nộp và phải thu theo sắc thuế, kỳ hạn; giải trình thuế tối thiểu toàn cầu khi áp dụng.'],
  ['V.20','Chi phí phải trả: chi tiết',75,'Nêu từng nội dung ngắn hạn/dài hạn.'],
  ['V.21','Phải trả khác và quá hạn',75,'Ghi các khoản mục, kỳ hạn và giải thích nợ quá hạn.'],
  ['V.22','Doanh thu chờ phân bổ',76,'Ghi nội dung theo thời hạn, doanh thu chưa thực hiện và khả năng không thực hiện hợp đồng khi áp dụng.'],
  ['V.23','Trái phiếu phát hành',76,'Ghi riêng thường và chuyển đổi; nêu kỳ hạn, điều khoản, lãi suất, phần nợ gốc/quyền chọn và biến động.'],
  ['V.24','Cổ phiếu ưu đãi phân loại là nợ',78,'Nêu mệnh giá, đối tượng và nghĩa vụ mua lại/trả cổ tức.'],
  ['V.25','Dự phòng phải trả: chi tiết',78,'Nêu loại dự phòng, cơ sở ước tính, phát sinh, sử dụng và hoàn nhập theo kỳ hạn.'],
  ['V.26','Thuế hoãn lại: chi tiết',79,'Ghi thuế suất, chênh lệch tạm thời, lỗ, ưu đãi và phần bù trừ có căn cứ.'],
  ['V.27','Vốn chủ sở hữu: giải trình',80,'Ghi biến động, cổ phiếu, cổ tức và các khoản hạch toán trực tiếp vốn chủ sở hữu nếu áp dụng.'],
  ['V.28','Đánh giá lại tài sản',82,'Nêu lý do, tài sản và quyết định đánh giá lại; phân biệt hai năm.'],
  ['V.29','Chênh lệch tỷ giá',82,'Tách chuyển đổi BCTC sang VND và các nguyên nhân khác.'],
  ['V.30','Khoản mục ngoài báo cáo tình hình tài chính',83,'Nêu thuê hoạt động, tài sản giữ hộ/thế chấp, ngoại tệ, nợ đã xử lý và lãi trả chậm nếu có.'],
  ['V.31','Tài sản giữ của bên khác hoặc nghĩa vụ bị giới hạn',84,'Nêu loại tài sản/nợ, căn cứ hợp đồng/pháp luật và số theo hai kỳ.'],
  ['V.32','Giải trình bổ sung B01',85,'Nêu căn cứ xác định giá trị tài sản phi tiền tệ được tài trợ, biếu tặng và các khoản bổ sung.'],
  ['VII.1b','Doanh thu bên liên quan',86,'Ghi chi tiết theo đối tượng; không cộng lần hai vào tổng doanh thu.'],
  ['VII.1c','Doanh thu căn hộ du lịch và loại tương tự',86,'Nêu quyền, nghĩa vụ và cách ghi nhận đối với giao dịch thuộc nhóm này.'],
  ['VII.9','Chi tiết chi phí bán hàng và quản lý',90,'Nêu các khoản từ 10% theo từng nhóm, chi phí khác và phần ghi giảm.'],
  ['VII.11','Giải trình thuế TNDN',91,'Nêu căn cứ chênh lệch thuế, điều chỉnh và thông tin bổ sung theo mẫu.'],
  ['VIII.1','Tiền bị hạn chế sử dụng',93,'Nêu giá trị và lý do; không gộp vào tiền sử dụng tự do.'],
  ['VIII.2','Giao dịch không bằng tiền',93,'Liệt kê và lượng hóa các nghiệp vụ không bằng tiền ảnh hưởng dòng tiền tương lai.'],
  ['VIII.3','Chi tiết đi vay thực thu',93,'Thuyết minh số tiền thu thực tế, phân theo hình thức.'],
  ['VIII.4','Chi tiết trả gốc vay thực chi',93,'Thuyết minh khoản trả thực tế, phân theo hình thức.'],
  ['VIII.5','Mua và thanh lý công ty con',94,'Nêu tổng giá trị, phần tiền, tiền bên được mua/bán và tài sản/nợ khác.'],
  ['IX.1','Nợ tiềm tàng và cam kết',94,'Nêu bản chất và thông tin tài chính có căn cứ.'],
  ['IX.2','Sự kiện sau ngày kết thúc kỳ',94,'Ghi sự kiện, đánh giá và các thông tin cần trình bày.'],
  ['IX.3','Bên liên quan chưa trình bày',94,'Ghi quan hệ, giao dịch và nội dung chưa trình bày ở phần trên.'],
  ['IX.4','Báo cáo bộ phận',94,'Nêu bộ phận theo VAS 28 khi thuộc phạm vi.'],
  ['IX.5','Thay đổi số liệu so sánh',94,'Giải thích điều chỉnh số đã trình bày ở niên độ trước nếu có.'],
  ['IX.6','Giả định hoạt động liên tục',94,'Nêu sự kiện, yếu tố không chắc chắn, kế hoạch và kết luận của Ban giám đốc khi có nghi ngờ đáng kể.'],
  ['IX.7','Giả định và ước tính quan trọng',95,'Nêu bản chất, lý do, giá trị bị ảnh hưởng, kịch bản và biện pháp.'],
  ['IX.8','Biện pháp khác',95,'Ghi biện pháp liên quan chưa được trình bày.'],
  ['X','Sửa đổi biểu mẫu',95,'Nêu tên, nội dung chỉ tiêu đã thay đổi và căn cứ thay đổi.'],
];

const tt133Fields:readonly Field[]=[
  ...common(10,'I.6'),
  ['II.2','Đồng tiền ghi sổ',10,'Nêu đồng tiền ghi sổ; nếu thay đổi, giải thích lý do và ảnh hưởng.',true],
  ['III','Tuyên bố chuẩn mực và chế độ kế toán',10,'Ghi tuyên bố được đơn vị xem xét, không mặc định tuân thủ.',true],
  ...(['Tỷ giá hối đoái','Chuyển đổi BCTC ngoại tệ sang VND','Tiền và tương đương tiền','Đầu tư tài chính','Nợ phải thu',
    'Hàng tồn kho','TSCĐ, thuê tài chính và BĐSĐT','Nợ phải trả','Chi phí đi vay','Vốn chủ sở hữu','Doanh thu','Chi phí']
    .map((label,i):Field=>['IV.'+(i+1),label,i<7?10:11,'Nêu nguyên tắc hoặc phương pháp đơn vị thực tế áp dụng; cung cấp căn cứ.'])),
  ['V.3đ','Nợ xấu và căn cứ khó thu hồi',12,'Ghi tổng nợ khó thu hồi và chi tiết liên quan, tách khỏi dự phòng.'],
  ['V.6','Giải trình bất động sản đầu tư',13,'Nêu biến động, thế chấp/cầm cố, số đã khấu hao hết còn sử dụng và giải trình liên quan.'],
  ['V.9d','Nợ quá hạn chưa thanh toán',14,'Ghi khoản nợ quá hạn và căn cứ xác định.'],
  ['V.13','Giải trình biến động vốn',15,'Nêu nguyên nhân biến động và thông tin khác về vốn chủ sở hữu.'],
  ['V.14','Khoản mục ngoài B01',16,'Nêu thuê ngoài, tài sản giữ hộ, ngoại tệ gốc, nợ đã xử lý hoặc lãi chưa ghi nhận doanh thu.'],
  ['V.15','Bên liên quan',16,'Nêu danh sách, giao dịch và thông tin chưa nêu ở những mục trước.'],
  ['V.16','Thông tin bổ sung B01',16,'Ghi các nội dung khác cần giải trình.'],
  ['VI.1b','Doanh thu bên liên quan',16,'Ghi chi tiết theo đối tượng, không cộng lại vào tổng doanh thu.'],
  ['VI.1c','Tiền thuê nhận trước',16,'Nếu đã ghi toàn bộ vào doanh thu, so với phương pháp phân bổ và nêu rủi ro tới lợi nhuận/dòng tiền tương lai.'],
  ['VII','Tiền bị hạn chế sử dụng',18,'Nêu giá trị và lý do khoản tiền hoặc tương đương tiền không được sử dụng.'],
  ['VIII.1','Nợ tiềm tàng và cam kết',19,'Nêu bản chất và thông tin tài chính có căn cứ.'],
  ['VIII.2','Sự kiện sau ngày kết thúc kỳ',19,'Ghi các sự kiện và tác động đến báo cáo.'],
  ['VIII.3','Thông tin so sánh',19,'Ghi các thay đổi trong nội dung BCTC các niên độ trước.'],
  ['VIII.4','Thông tin về hoạt động liên tục',19,'Nêu thông tin mà đơn vị có căn cứ để trình bày.'],
  ['VIII.5','Thông tin khác',19,'Ghi thông tin hữu ích khác và việc thuê dịch vụ kế toán nếu có.'],
];

export const B09_NARRATIVE_LENGTH=6000;
export const B09_NARRATIVE_SOURCE_LENGTH=400;
const registry=Object.fromEntries((['TT99','TT133'] as const).map(regime=>[regime,
  (regime==='TT99'?tt99Fields:tt133Fields).map(([id,label,page,prompt,required]):NarrativeDefinition=>
    ({id,label,prompt,required:required===true,reference:b09Reference(regime==='TT99'?'99':'133',id,page)})),
])) as Record<B09Regime,NarrativeDefinition[]>;

export const b09NarrativeDefinitions=(regime:B09Regime):readonly NarrativeDefinition[]=>registry[regime];

export function reviewB09Narratives(regime:B09Regime,entries:B09Narratives|undefined):Issue[] {
  const definitions=b09NarrativeDefinitions(regime);
  if(entries&&Object.keys(entries).some(id=>!definitions.some(def=>def.id===id)))
    throw new Error('Mã mục thuyết minh không thuộc mẫu B09 đã chọn.');
  const issues:Issue[]=[];
  const form=regime==='TT99'?'B09-DN':'B09-DNN';
  const conditional:string[]=[];
  for(const def of definitions) {
    const entry=entries?.[def.id];
    if(entry && (!['disclosed','not-applicable'].includes(entry.state) || typeof entry.text!=='string' ||
      typeof entry.source!=='string' || entry.text.length>B09_NARRATIVE_LENGTH || entry.source.length>B09_NARRATIVE_SOURCE_LENGTH))
      throw new Error('Dữ liệu thuyết minh không hợp lệ tại '+def.id+'.');
    const base={form,code:def.id,period:'current' as const,reference:def.reference,evidence:entry?.source.trim()?
      [{sourceId:'Căn cứ do người dùng cung cấp',location:entry.source}]:[]};
    if(!entry && !def.required){conditional.push(def.id);continue;}
    if(!entry || !entry.text.trim() || !entry.source.trim()) {
      issues.push({...base,id:'B09_NARRATIVE_MISSING',status:'NOT_VERIFIABLE',
        message:def.label+': '+(entry?'thiếu nội dung, lý do hoặc căn cứ.':'chưa cung cấp nội dung và căn cứ.')});
    } else if(entry.state==='not-applicable' && def.required) {
      issues.push({...base,id:'B09_NARRATIVE_REQUIRED',status:'ERROR',
        message:def.label+': đây là mục cần có nội dung, không thể đánh dấu không áp dụng.'});
    } else {
      issues.push({...base,id:'B09_NARRATIVE_REVIEW',status:'REVIEW_REQUIRED',message:def.label+
        (entry.state==='not-applicable'?': cần xác minh lý do không áp dụng.':': đã ghi nhận, cần rà soát nội dung và căn cứ.')});
    }
  }
  if(conditional.length) issues.push({id:'B09_NARRATIVE_SCOPE',form,code:'',period:'current',status:'NOT_VERIFIABLE',
    reference:definitions[0].reference,evidence:[],message:'Chưa đánh giá các mục có điều kiện: '+conditional.join(', ')+'.'});
  return issues;
}
