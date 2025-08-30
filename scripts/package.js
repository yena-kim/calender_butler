import fs from 'fs';
import path from 'path';
import archiver from 'archiver';

async function packageExtension() {
  const output = fs.createWriteStream('calendar-butler-v1.0.0.zip');
  const archive = archiver('zip', { zlib: { level: 9 } });

  return new Promise((resolve, reject) => {
    output.on('close', () => {
      console.log('✅ Extension packaged successfully!');
      console.log(`📦 Package size: ${archive.pointer()} bytes`);
      resolve();
    });

    archive.on('error', (err) => {
      reject(err);
    });

    archive.pipe(output);
    
    // dist 폴더 전체를 압축
    archive.directory('dist/', false);
    
    archive.finalize();
  });
}

packageExtension().catch(console.error); 