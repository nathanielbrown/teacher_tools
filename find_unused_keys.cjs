const fs = require('fs');
const path = require('path');

const i18nDir = path.join(__dirname, 'src', 'i18n');
const srcDir = path.join(__dirname, 'src');

/**
 * Patterns that represent dynamic key construction in the codebase.
 * These keys are used by concatenating strings or using template literals.
 */
const dynamicPatterns = [
  /^tool\.[a-z0-9]+\.(name|info|description)$/,
  /^dashboard\.subsection\.[a-z]+$/,
  /^dashboard\.section\.[a-z]+\.title$/,
  /^clock\.number\.\d+$/,
  /^clock\.words\..+$/,
  /^eventcalendar\.topic\..+$/,
  /^settings\.language\.[a-z]{2}$/,
  /^colourHunt\.color\.[a-z]+$/,
  /^guessingGame\.(topic|item)\..+$/,
  /^behaviourdiamond\.level\..+$/,
  /^config\.audio\..+$/,
  /^countdown\.(visual_mode|sound)\..+$/,
  /^metronome\.sound\..+$/,
  /^stopwatch\.sound\..+$/,
  /^higherorlower\.settings\.range\..+$/,
  /^imagereveal\.effect\..+$/,
  /^groupname\.(adj|noun)\..+$/,
  /^simonsays\.command\..+$/,
  /^soundlevel\.status\..+$/,
  /^storystarters\.prompt\..+$/,
  /^wordbuilder\.(group|mode|case|speed|legend)\..+$/,
  /^wyr\.level\..+$/,
  /^[a-z0-9.]+\.help\.(title|step\d+)$/i,
  /^molecularmodels\.view\..+$/,
  /^molecularmodels\.camera\..+$/,
  /^molecularmodels\.element\..+$/,
  /^molecularmodels\.molecule\..+$/,
  /^molecularmodels\.geometry\..+$/,
  /^molecularmodels\.category\..+$/,
  /^molecularmodels\.fact\..+$/,
  /^molecularmodels\.challenge\..+$/,
  /^molecularmodels\.dimension\..+$/,
  /^tangram\.piece\..+$/,
  /^tangram\.puzzle\..+$/,
  /^tangram\.difficulty\..+$/,
  /^tangram\.palette\..+$/,
  /^tangram\.symmetry\..+$/,
  /^tangram\.grid\..+$/,
  /^tellingtime\.mode\..+$/,
  /^tellingtime\.difficulty\..+$/,
  /^tellingtime\.words\..+$/,
  /^sinkorfloat\.object\..+$/,
  /^sinkorfloat\.material\..+$/,
  /^sinkorfloat\.liquid\..+$/,
  /^areaperimeter\.mode\..+$/,
  /^areaperimeter\.challenge\..+$/,
  /^areaperimeter\.unit\..+$/,
  /^areaperimeter\.size\..+$/,
  /^areaperimeter\.preset\..+$/,
  /^circuits\.level\..+$/,
  /^circuits\.tab\..+$/,
  /^circuits\.tool\..+$/,
  /^circuits\.preset\..+$/,
  /^circuits\.challenge\..+$/,
  /^circuits\.style\..+$/,
  /^circuits\.flow\..+$/,
  /^sentencebuilder\.mode\..+$/,
  /^sentencebuilder\.pos\..+$/,
  /^sentencebuilder\.difficulty\..+$/,
  /^foldingnets\.shape\..+$/,
  /^foldingnets\.variant\..+$/,
  /^foldingnets\.mode\..+$/,
  /^foldingnets\.camera\..+$/,
  /^periodictable\.category\..+$/,
  /^periodictable\.trend\..+$/,
  /^periodictable\.state\..+$/,
  /^periodictable\.mode\..+$/,
  /^periodictable\.scope\..+$/,
  /^bohratom\.mode\..+$/,
  /^bohratom\.charge\..+$/,
  /^bohratom\.stability\..+$/,
  /^bohratom\.difficulty\..+$/,
  /^bohratom\.hint\..+$/,
  /^statsexplorer\.chart\..+$/,
  /^statsexplorer\.preset\..+$/,
  /^statsexplorer\.shape\..+$/,
  /^statsexplorer\.stdMode\..+$/,
  /^kinematics\.mode\..+$/,
  /^kinematics\.gravity\..+$/,
  /^rayoptics\.mode\..+$/,
  /^rayoptics\.element\..+$/,
  /^rayoptics\.nature\..+$/,
  /^rayoptics\.orientation\..+$/,
  /^rayoptics\.size\..+$/,
  /^rayoptics\.material\..+$/,
];

function isDynamic(key) {
  return dynamicPatterns.some(pattern => pattern.test(key));
}

function getKeysFromEn() {
  const enPath = path.join(i18nDir, 'en.json');
  if (!fs.existsSync(enPath)) return [];
  const enContent = JSON.parse(fs.readFileSync(enPath, 'utf8'));
  return Object.keys(enContent);
}

function getAllFiles(dirPath, arrayOfFiles) {
  const files = fs.readdirSync(dirPath);
  arrayOfFiles = arrayOfFiles || [];

  files.forEach(function(file) {
    const fullPath = path.join(dirPath, file);
    if (fs.statSync(fullPath).isDirectory()) {
      arrayOfFiles = getAllFiles(fullPath, arrayOfFiles);
    } else {
      if (file.endsWith('.ts') || file.endsWith('.tsx')) {
        arrayOfFiles.push(fullPath);
      }
    }
  });

  return arrayOfFiles;
}

function findUnusedKeys() {
  const keys = getKeysFromEn();
  const files = getAllFiles(srcDir);

  const unusedKeys = [];
  const dynamicKeys = [];

  // Single-pass token extraction for O(1) lookup of standard dotted i18n keys
  const usedTokens = new Set();
  const tokenRegex = /['"`]([A-Za-z0-9_.-]+)['"`]/g;
  const simpleKeyRegex = /^[A-Za-z0-9_.-]+$/;
  const fileContents = files.map((file) => {
    const content = fs.readFileSync(file, 'utf8');
    let match;
    while ((match = tokenRegex.exec(content)) !== null) {
      usedTokens.add(match[1]);
    }
    return content;
  });

  keys.forEach((key) => {
    // If it matches a known dynamic pattern, we assume it's used
    if (isDynamic(key)) {
      dynamicKeys.push(key);
      return;
    }

    if (simpleKeyRegex.test(key)) {
      if (!usedTokens.has(key)) {
        unusedKeys.push(key);
      }
      return;
    }

    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`['"\`]${escaped}['"\`]`);
    const found = fileContents.some((content) => re.test(content));
    if (!found) {
      unusedKeys.push(key);
    }
  });

  return {
    totalChecked: keys.length,
    unused: unusedKeys,
    dynamicAssumedUsed: dynamicKeys.length,
  };
}

// If run directly
if (require.main === module) {
  const results = findUnusedKeys();
  console.log(`\nChecked ${results.totalChecked} keys.`);
  console.log(`Assumed ${results.dynamicAssumedUsed} keys are used dynamically (ignored).`);
  console.log(`Found ${results.unused.length} potentially unused keys:`);
  results.unused.forEach(k => console.log(` - ${k}`));
  console.log('\n');
}

module.exports = { findUnusedKeys };
