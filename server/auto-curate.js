/**
 * Automatic Curated Locations Generator
 * 
 * This script automatically finds good image IDs for all cities
 * by trying multiple small search areas until it finds coverage.
 * 
 * Run with: node server/auto-curate.js
 */

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env.local') });

const MAPILLARY_TOKEN = process.env.NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN;

if (!MAPILLARY_TOKEN) {
  console.error('❌ NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN not found in .env.local');
  process.exit(1);
}

// Load regions from constants
const constantsPath = path.resolve(__dirname, '../src/lib/constants.ts');
const constantsContent = fs.readFileSync(constantsPath, 'utf8');

// Extract SPAWN_REGIONS array
const regionsMatch = constantsContent.match(/SPAWN_REGIONS: SpawnRegion\[\] = \[([\s\S]*?)\];/);
if (!regionsMatch) {
  console.error('❌ Could not parse SPAWN_REGIONS from constants.ts');
  process.exit(1);
}

// Parse regions
const regions = [];
const regionLines = regionsMatch[1].split('\n');
let currentRegion = {};

for (const line of regionLines) {
  const nameMatch = line.match(/name: '([^']+)'/);
  const bboxMatch = line.match(/bbox: \[([-\d., ]+)\]/);
  
  if (nameMatch) {
    currentRegion.name = nameMatch[1];
  }
  if (bboxMatch) {
    currentRegion.bbox = bboxMatch[1].split(',').map(n => parseFloat(n.trim()));
    regions.push({ ...currentRegion });
    currentRegion = {};
  }
}

console.log(`\n🌍 Auto-generating curated locations for ${regions.length} cities...\n`);

// Try multiple search strategies to find PANORAMA images
async function findImagesForCity(region) {
  const [minLng, minLat, maxLng, maxLat] = region.bbox;
  const centerLng = (minLng + maxLng) / 2;
  const centerLat = (minLat + maxLat) / 2;
  
  // Strategy 1: Try center with small radius
  const searchAreas = [
    { lng: centerLng, lat: centerLat, delta: 0.01 },
    { lng: centerLng, lat: centerLat, delta: 0.015 },
    // Try 4 corners
    { lng: minLng + 0.05, lat: minLat + 0.05, delta: 0.01 },
    { lng: maxLng - 0.05, lat: minLat + 0.05, delta: 0.01 },
    { lng: minLng + 0.05, lat: maxLat - 0.05, delta: 0.01 },
    { lng: maxLng - 0.05, lat: maxLat - 0.05, delta: 0.01 },
    // Try random spots
    { lng: centerLng + (Math.random() - 0.5) * 0.1, lat: centerLat + (Math.random() - 0.5) * 0.1, delta: 0.01 },
    { lng: centerLng + (Math.random() - 0.5) * 0.1, lat: centerLat + (Math.random() - 0.5) * 0.1, delta: 0.01 },
  ];
  
  for (const area of searchAreas) {
    const bbox = [
      area.lng - area.delta,
      area.lat - area.delta,
      area.lng + area.delta,
      area.lat + area.delta
    ].join(',');
    
    // Request panorama images only (is_pano=true)
    const url = `https://graph.mapillary.com/images?bbox=${bbox}&is_pano=true&fields=id&limit=10&access_token=${MAPILLARY_TOKEN}`;
    
    try {
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.data && data.data.length > 0) {
        // Found panorama images! Return up to 3
        return data.data.slice(0, 3).map(img => img.id);
      }
    } catch (e) {
      // Continue to next area
    }
    
    // Small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  
  return null;
}

async function generateCuratedLocations() {
  const results = [];
  const failed = [];
  
  for (let i = 0; i < regions.length; i++) {
    const region = regions[i];
    process.stdout.write(`[${i + 1}/${regions.length}] ${region.name}... `);
    
    const imageIds = await findImagesForCity(region);
    
    if (imageIds && imageIds.length > 0) {
      console.log(`✓ Found ${imageIds.length} images`);
      results.push({
        city: region.name,
        imageIds: imageIds
      });
    } else {
      console.log(`✗ No coverage`);
      failed.push(region.name);
    }
    
    // Rate limit: wait 100ms between cities
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  console.log('\n' + '='.repeat(60));
  console.log(`\n✓ Cities with coverage: ${results.length}`);
  console.log(`✗ Cities without coverage: ${failed.length}\n`);
  
  if (failed.length > 0) {
    console.log('⚠️  Cities without coverage (consider removing):');
    failed.forEach(city => console.log(`  - ${city}`));
    console.log('');
  }
  
  // Save curated locations
  const curatedPath = path.resolve(__dirname, 'curated-locations.json');
  fs.writeFileSync(curatedPath, JSON.stringify(results, null, 2));
  console.log(`✓ Saved ${results.length} cities to curated-locations.json\n`);
  
  // Save failed cities list
  if (failed.length > 0) {
    const failedPath = path.resolve(__dirname, 'cities-no-coverage.txt');
    fs.writeFileSync(failedPath, failed.join('\n'));
    console.log(`✓ Saved list of ${failed.length} cities without coverage\n`);
  }
  
  console.log('🎉 Done! Your curated locations are ready to use.\n');
  console.log('Next steps:');
  console.log('  1. Restart your server');
  console.log('  2. (Optional) Remove cities from constants.ts that have no coverage');
  console.log('  3. Start a party game and test!\n');
}

generateCuratedLocations().catch(console.error);
