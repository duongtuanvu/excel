import { readTT99Upload } from '../tt99-import';
import type { MisaPeriod } from '../misa-layout';

type Request = { file: File; period: MisaPeriod };
export type TT99UploadResult = ReturnType<typeof readTT99Upload>;
export type TT99UploadMessage = { ok: true; result: TT99UploadResult } | { ok: false; message: string };

self.onmessage = async (event: MessageEvent<Request>) => {
  const {file,period} = event.data;
  try {
    const result = readTT99Upload(file.name,await file.arrayBuffer(),period);
    self.postMessage({ok:true,result} satisfies TT99UploadMessage);
  } catch (e) {
    self.postMessage({ok:false,message:e instanceof Error ? e.message : 'Không đọc được tệp nguồn TT99.'} satisfies TT99UploadMessage);
  }
};
