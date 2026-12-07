import type { Form, Indicator, LegalReference } from './core.ts';

const url = 'https://congbao.chinhphu.vn/tai-ve-van-ban-so-133-2016-tt-btc-21048-15524?format=pdf';
const ref = (code:string,page:number): LegalReference => ({
  document:'133/2016/TT-BTC',section:'Hướng dẫn B03-DNN trực tiếp, mục 2.4.4 · mã '+code,page,url:url+'#page='+(page-1),
});
const line = (code:string,label:string,page:number,nonPositive=false): Indicator =>
  ({code,label,input:'Số trình bày trên B03-DNN theo phương pháp trực tiếp',reference:ref(code,page),
    ...(nonPositive ? {sign:'non-positive' as const} : {})});
const total = (code:string,label:string,page:number,children:string): Indicator =>
  ({code,label,reference:ref(code,page),terms:children.split(' ').map(code=>({code,sign:1}))});

export const TT133_B03_DIRECT: Form = {
  id:'B03-DNN',title:'Báo cáo lưu chuyển tiền tệ (trực tiếp)',indicators:[
    line('01','Tiền thu từ bán hàng, cung cấp dịch vụ và doanh thu khác',42),
    line('02','Tiền chi trả cho người cung cấp hàng hóa, dịch vụ',42,true),
    line('03','Tiền chi trả cho người lao động',43,true),
    line('04','Tiền lãi vay đã trả',43,true),
    line('05','Thuế TNDN đã nộp',43,true),
    line('06','Tiền thu khác từ hoạt động kinh doanh',44),
    line('07','Tiền chi khác cho hoạt động kinh doanh',44,true),
    total('20','Lưu chuyển tiền thuần từ hoạt động kinh doanh',44,'01 02 03 04 05 06 07'),
    line('21','Tiền chi để mua sắm, xây dựng TSCĐ, BĐSĐT và các tài sản dài hạn khác',51,true),
    line('22','Tiền thu từ thanh lý, nhượng bán TSCĐ, BĐSĐT và các tài sản dài hạn khác',52),
    line('23','Tiền chi cho vay, đầu tư góp vốn vào đơn vị khác',53,true),
    line('24','Tiền thu hồi cho vay, đầu tư góp vốn vào đơn vị khác',53),
    line('25','Tiền thu lãi cho vay, cổ tức và lợi nhuận được chia',53),
    total('30','Lưu chuyển tiền thuần từ hoạt động đầu tư',54,'21 22 23 24 25'),
    line('31','Tiền thu từ phát hành cổ phiếu, nhận vốn góp của chủ sở hữu',54),
    line('32','Tiền trả lại vốn góp cho các chủ sở hữu, mua lại cổ phiếu của doanh nghiệp đã phát hành',54,true),
    line('33','Tiền thu từ đi vay',55),
    line('34','Tiền trả nợ gốc vay và nợ gốc thuê tài chính',55,true),
    line('35','Cổ tức, lợi nhuận đã trả cho chủ sở hữu',55,true),
    total('40','Lưu chuyển tiền thuần từ hoạt động tài chính',55,'31 32 33 34 35'),
    total('50','Lưu chuyển tiền thuần trong kỳ',56,'20 30 40'),
    line('60','Tiền và tương đương tiền đầu kỳ',56),
    line('61','Ảnh hưởng của thay đổi tỷ giá hối đoái quy đổi ngoại tệ',56),
    total('70','Tiền và tương đương tiền cuối kỳ',56,'50 60 61'),
  ],
};

const indirectRef = (code:string,page:number): LegalReference =>
  ({...ref(code,page),section:'Hướng dẫn B03-DNN gián tiếp, mục 2.4.4 · mã '+code});
const adjustment = (code:string,label:string,page:number,negative=false): Indicator =>
  ({code,label,input:'Số đã phân loại từ sổ theo phương pháp gián tiếp',
    reference:indirectRef(code,page),...(negative ? {sign:'non-positive' as const} : {})});
const sum = (code:string,label:string,page:number,terms:string): Indicator =>
  ({...total(code,label,page,terms),reference:indirectRef(code,page)});

// Follow the two equations printed in the signed guidance, not an inferred
// formula from the wording of the row-09 label or the TT99 form.
export const TT133_B03_INDIRECT: Form = {
  id:'B03-DNN',title:'Báo cáo lưu chuyển tiền tệ (gián tiếp)',indicators:[
    adjustment('01','Lợi nhuận trước thuế',45),
    sum('02','Điều chỉnh cho các khoản',45,'03 04 05 06 07 08'),
    adjustment('03','Khấu hao TSCĐ và BĐSĐT',45),
    adjustment('04','Các khoản dự phòng',46),
    adjustment('05','Lãi, lỗ tỷ giá do đánh giá lại khoản mục tiền tệ có gốc ngoại tệ',46),
    adjustment('06','Lãi, lỗ từ hoạt động đầu tư',47),
    adjustment('07','Chi phí lãi vay',47),
    adjustment('08','Các khoản điều chỉnh khác',47),
    sum('09','Lợi nhuận từ hoạt động kinh doanh trước thay đổi vốn lưu động',47,'10 11 12 13 14 15 16 17 18'),
    adjustment('10','Tăng, giảm các khoản phải thu',47),
    adjustment('11','Tăng, giảm hàng tồn kho',48),
    adjustment('12','Tăng, giảm các khoản phải trả (không kể lãi vay và thuế TNDN phải nộp)',49),
    adjustment('13','Tăng, giảm chi phí trả trước',49),
    adjustment('14','Tăng, giảm chứng khoán kinh doanh',49),
    adjustment('15','Tiền lãi vay đã trả',50,true),
    adjustment('16','Thuế TNDN đã nộp',50,true),
    adjustment('17','Tiền thu khác từ hoạt động kinh doanh',50),
    adjustment('18','Tiền chi khác cho hoạt động kinh doanh',51,true),
    sum('20','Lưu chuyển tiền thuần từ hoạt động kinh doanh',51,'01 02 09'),
    ...TT133_B03_DIRECT.indicators.filter(item=>item.code >= '21').map((item):Indicator=>{
      const base={code:item.code,label:item.label,sign:item.sign,reference:indirectRef(item.code,item.reference.page!)};
      return item.terms ? {...base,terms:item.terms} : {...base,input:'Số đã phân loại từ sổ theo phương pháp gián tiếp'};
    }),
  ],
};
