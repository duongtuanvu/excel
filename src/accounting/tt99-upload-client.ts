import { LIMITS } from '../model';
import type { MisaPeriod } from '../misa-layout';
import type { TT99UploadMessage, TT99UploadResult } from './tt99-upload.worker';

export async function readTT99InWorker(file: File, period: MisaPeriod, signal: AbortSignal): Promise<TT99UploadResult> {
  if (!file.size || file.size > LIMITS.fileBytes) throw new Error('Tệp TT99 phải không rỗng và tối đa 25 MiB.');
  signal.throwIfAborted();
  const worker = new Worker(new URL('./tt99-upload.worker.ts',import.meta.url),{type:'module'});
  return new Promise<TT99UploadResult>((resolve,reject)=>{
    const close = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      worker.terminate();
    };
    const fail = (e: unknown) => { close(); reject(e); };
    const abort = () => fail(signal.reason);
    const timer = setTimeout(()=>fail(new Error('Đọc tệp TT99 quá 45 giây. Hãy chia nhỏ tệp và thử lại.')),45_000);
    signal.addEventListener('abort',abort,{once:true});
    worker.onmessage = (event: MessageEvent<TT99UploadMessage>) => {
      close();
      if (event.data.ok) resolve(event.data.result);
      else reject(new Error(event.data.message));
    };
    worker.onerror = event => {
      event.preventDefault();
      fail(new Error('Không khởi tạo được bộ đọc tệp TT99.'));
    };
    worker.onmessageerror = () => fail(new Error('Không đọc được kết quả từ bộ đọc tệp TT99.'));
    try { worker.postMessage({file,period}); }
    catch { fail(new Error('Không chuyển được tệp vào bộ đọc TT99.')); }
  });
}
