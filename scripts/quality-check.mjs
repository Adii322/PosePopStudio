import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = process.cwd();
const require = createRequire(import.meta.url);
let ts;
try {
  ts = require('typescript');
} catch {
  console.error('FAIL: TypeScript belum terpasang. Jalankan npm install terlebih dahulu.');
  process.exit(1);
}

const errors = [];
const warnings = [];
const readJson = (relativePath) => JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8'));
const packageJson = readJson('package.json');
const appJson = readJson('app.json');
const app = appJson.expo ?? {};
const dependencies = packageJson.dependencies ?? {};
const expectedDependencies = ['expo-asset', 'expo-audio', 'expo-document-picker'];

for (const dependency of expectedDependencies) {
  if (!dependencies[dependency]) errors.push(`Dependency wajib belum tercantum: ${dependency}`);
}

if (app.ios?.bundleIdentifier !== 'com.adi.posepopstudio') {
  errors.push(`Bundle ID berubah/tidak sesuai: ${app.ios?.bundleIdentifier ?? '(kosong)'}`);
}
if (app.ios?.supportsTablet !== true) {
  errors.push('Dukungan iPad belum diaktifkan (ios.supportsTablet harus true).');
}

const plugins = (app.plugins ?? []).map((plugin) => Array.isArray(plugin) ? plugin[0] : plugin);
for (const plugin of ['expo-camera', 'expo-audio', 'expo-document-picker', 'expo-media-library']) {
  if (!plugins.includes(plugin)) errors.push(`Config plugin belum terdaftar: ${plugin}`);
}

const gitignore = fs.readFileSync(path.join(root, '.gitignore'), 'utf8');
if (!gitignore.split(/\r?\n/).includes('/ios/')) errors.push('.gitignore harus memakai /ios/ agar folder ios pada local modules tidak diabaikan.');
if (gitignore.split(/\r?\n/).includes('ios/')) errors.push('.gitignore masih memiliki aturan ios/ yang mengabaikan semua folder ios, termasuk native local modules.');
const codemagic = fs.readFileSync(path.join(root, 'codemagic.yaml'), 'utf8');
if (!codemagic.includes('SCHEME="PosePopStudio"')) errors.push('Codemagic harus memilih Xcode scheme PosePopStudio secara eksplisit.');
if (!codemagic.includes('PosePopStudio.app')) errors.push('Langkah Package IPA harus mencari PosePopStudio.app secara spesifik.');

const appSource = fs.readFileSync(path.join(root, 'App.tsx'), 'utf8');
const catalogSource = fs.readFileSync(path.join(root, 'src/templates/catalog.ts'), 'utf8');
for (const layoutId of ['pair-stack', 'trio-stack', 'four-grid', 'four-stack', 'five-wide-bottom', 'six-two-by-three', 'seven-wide-bottom', 'eight-two-by-four']) {
  if (!catalogSource.includes(`'${layoutId}'`)) errors.push(`Preset layout tidak ditemukan: ${layoutId}`);
}
if (!catalogSource.includes('const fourThreeRatio = 4 / 3')) errors.push('Slot standar harus memakai rasio 4:3.');
if (appSource.includes('autoCropPhoto(processedUri, aspectRatio)')) errors.push('Auto crop tidak boleh dijalankan saat capture; crop dilakukan di Template Editor.');
if (!appSource.includes('Lewati pose')) errors.push('Wizard pose harus menyediakan opsi Lewati pose.');
if (!fs.existsSync(path.join(root, 'tsconfig.json'))) errors.push('tsconfig.json belum tersedia untuk resolusi TypeScript di editor.');
if (!appSource.includes('LayoutPreview count={selectedCount}')) errors.push('Pilihan template setup harus menampilkan pratinjau layout sesuai jumlah foto.');
if (appSource.includes('Filter foto') || appSource.includes('Kekuatan efek')) errors.push('Kontrol filter foto/strength harus tetap berada di luar Template Editor.');

const audioPlugin = (app.plugins ?? []).find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-audio');
if (audioPlugin && (audioPlugin[1]?.microphonePermission !== false || audioPlugin[1]?.enableBackgroundPlayback !== false)) {
  errors.push('Konfigurasi expo-audio berubah: mikrofon dan background playback seharusnya tetap nonaktif.');
}

const requiredFiles = [
  'App.tsx',
  'src/music/MusicStudio.tsx',
  'src/video/VideoStudio.tsx',
  'modules/posepop-ar/expo-module.config.json',
  'modules/posepop-ar/ios/PosePopTemplateScanner.swift',
  'modules/posepop-ar/ios/PosePopAutoCropper.swift',
  'modules/posepop-video/expo-module.config.json',
  'modules/posepop-video/ios/PosePopVideoModule.swift',
  'modules/posepop-video/src/index.ts',
  'src/templates/PhotoStripCanvas.tsx',
  ...Array.from({ length: 6 }, (_, index) => `assets/poses/group-duo-${String(index + 1).padStart(2, '0')}.png`),
  ...Array.from({ length: 6 }, (_, index) => `assets/poses/group-trio-${String(index + 1).padStart(2, '0')}.png`),
];
for (const relativePath of requiredFiles) {
  if (!fs.existsSync(path.join(root, relativePath))) errors.push(`File project tidak ditemukan: ${relativePath}`);
}

const excludedDirectories = new Set(['node_modules', '.git', 'ios', 'android', 'build', 'dist']);
const sourceFiles = [];
function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && excludedDirectories.has(entry.name)) continue;
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(absolutePath);
    else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.d.ts')) sourceFiles.push(absolutePath);
  }
}
walk(root);

let syntaxErrorCount = 0;
for (const absolutePath of sourceFiles) {
  const source = fs.readFileSync(absolutePath, 'utf8');
  const result = ts.transpileModule(source, {
    fileName: absolutePath,
    reportDiagnostics: true,
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2020,
      module: ts.ModuleKind.ESNext,
      isolatedModules: true,
    },
  });
  for (const diagnostic of result.diagnostics ?? []) {
    if (diagnostic.category !== ts.DiagnosticCategory.Error) continue;
    syntaxErrorCount += 1;
    const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n');
    errors.push(`${path.relative(root, absolutePath)}: ${message}`);
  }
}

try {
  const lock = readJson('package-lock.json');
  const lockDependencies = lock.packages?.['']?.dependencies ?? {};
  const manifestNames = Object.keys(dependencies).sort();
  const lockNames = Object.keys(lockDependencies).sort();
  if (JSON.stringify(manifestNames) !== JSON.stringify(lockNames)) {
    warnings.push('package-lock.json belum sinkron dengan package.json. Jalankan npm install dan commit kedua file sebelum build Codemagic.');
  }
} catch {
  warnings.push('package-lock.json belum tersedia; jalankan npm install sebelum build Codemagic.');
}

console.log(`Source TypeScript/TSX diperiksa: ${sourceFiles.length} file`);
console.log(`Syntax diagnostics: ${syntaxErrorCount}`);
if (warnings.length) {
  for (const warning of warnings) console.warn(`WARN: ${warning}`);
}
if (errors.length) {
  for (const error of errors) console.error(`FAIL: ${error}`);
  process.exit(1);
}
console.log('PASS: pemeriksaan struktur project, konfigurasi, dependency wajib, Bundle ID, dan syntax source.');
