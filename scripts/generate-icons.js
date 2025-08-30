import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

const ICON_SIZES = [16, 48, 128];
const INPUT_SVG = 'public/icons/icon-base.svg';
const OUTPUT_DIR = 'public/icons/';

async function generateIcons() {
  try {
    console.log('🎨 캘집사 아이콘 생성 시작...');
    
    // SVG 파일 존재 확인
    if (!fs.existsSync(INPUT_SVG)) {
      throw new Error(`SVG 파일을 찾을 수 없습니다: ${INPUT_SVG}`);
    }
    
    // 출력 디렉토리 존재 확인
    if (!fs.existsSync(OUTPUT_DIR)) {
      fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    }
    
    // 각 크기별로 PNG 생성
    for (const size of ICON_SIZES) {
      const outputPath = path.join(OUTPUT_DIR, `${size}.png`);
      
      console.log(`📐 ${size}×${size}px 아이콘 생성 중...`);
      
      await sharp(INPUT_SVG)
        .resize(size, size)
        .png({
          quality: 100,
          progressive: false,
          compressionLevel: 9
        })
        .toFile(outputPath);
        
      console.log(`✅ ${outputPath} 생성 완료`);
    }
    
    console.log('\n🎉 모든 아이콘 생성 완료!');
    console.log('\n📁 생성된 파일들:');
    
    // 생성된 파일들 확인
    for (const size of ICON_SIZES) {
      const filePath = path.join(OUTPUT_DIR, `${size}.png`);
      if (fs.existsSync(filePath)) {
        const stats = fs.statSync(filePath);
        console.log(`   ${size}.png (${(stats.size / 1024).toFixed(2)}KB)`);
      }
    }
    
    console.log('\n🚀 다음 단계:');
    console.log('   1. npm run build');
    console.log('   2. Chrome에서 확장 프로그램 새로고침');
    console.log('   3. 툴바에서 캘집사 아이콘 확인');
    
  } catch (error) {
    console.error('❌ 아이콘 생성 실패:', error.message);
    process.exit(1);
  }
}

generateIcons(); 