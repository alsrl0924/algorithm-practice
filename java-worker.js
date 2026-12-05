let bridge;

async function initialize(id) {
  const response = await fetch(new URL('./practice-bridge.jar', self.location.href));
  if (!response.ok) throw new Error(`Java 실행 파일을 열 수 없습니다. (${response.status})`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  importScripts('https://cjrtnc.leaningtech.com/5.0/loader.js');
  self.postMessage({ id, progress: 'Java 런타임을 시작하고 있습니다.' });
  await cheerpjInit({ version: 21, status: 'none' });
  self.postMessage({ id, progress: '연습실의 Java 컴파일러를 불러오고 있습니다.' });
  const jar = '/str/practice-bridge.jar';
  cheerpOSAddStringFile(jar, bytes);
  const library = await cheerpjRunLibrary(jar);
  bridge = await library.practice.PracticeBridge;
}

self.addEventListener('message', async ({ data }) => {
  const { id, operation, args } = data;
  try {
    let value;
    if (operation === 'init') await initialize(id);
    else if (operation === 'compile') value = String(await bridge.compile(...args));
    else if (operation === 'run') value = String(await bridge.run(...args));
    else throw new Error('Unknown Java runner operation');
    self.postMessage({ id, value });
  } catch (error) {
    self.postMessage({ id, error: String(error?.message ?? error) });
  }
});
