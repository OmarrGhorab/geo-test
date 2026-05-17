/**
 * Test Mapillary Coverage for All Cities
 * 
 * This script tests which cities have Mapillary coverage.
 * Run with: node server/test-coverage.js
 * 
 * It will output:
 * - Cities with good coverage (✓)
 * - Cities with no coverage (✗)
 * - Real image IDs you can use for curated locations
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

// Extract SPAWN_REGIONS array (simple regex parsing)
const regionsMatch = constantsContent.match(/SPAWN_REGIONS: SpawnRegion\[\] = \[([\s\S]*?)\];/);
if (!regionsMatch) {
  console.error('❌ Could not parse SPAWN_REGIONS from constants.ts');
  process.exit(1);
}

// Parse regions (simple approach)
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

console.log(`\n🌍 Testing Mapillary coverage for ${regions.length} cities...\n`);
console.log(`🔑 Token: ${MAPILLARY_TOKEN.substring(0, 20)}...`);
console.log(`📍 Testing API connection first...\n`);

// Test API connection with a known location (New York) - SMALL bbox
async function testAPIConnection() {
  // Use a VERY small bbox (about 1km x 1km in Manhattan)
  // Format: [west, south, east, north] = [minLng, minLat, maxLng, maxLat]
  console.log('Testing with small bbox (Times Square area)...');
  let testUrl = `https://graph.mapillary.com/images?bbox=-73.988,40.757,-73.985,40.760&fields=id&limit=1&access_token=${MAPILLARY_TOKEN}`;
  try {
    let response = await fetch(testUrl);
    let data = await response.json();
    
    console.log(`Response status: ${response.status}`);
    if (data.error) {
      console.log(`Error: ${JSON.stringify(data.error)}`);
      console.error('\n💡 API Error - check the error message above\n');
      process.exit(1);
    } else {
      console.log(`Data received: ${JSON.stringify(data).substring(0, 150)}`);
    }
    
    if (data.data && data.data.length > 0) {
      console.log(`✓ API connection successful! Found test image: ${data.data[0].id}\n`);
      return 'param';
    } else {
      console.log(`✓ API connection successful but no images in test area (this is OK)\n`);
      return 'param';
    }
  } catch (e) {
    console.error(`✗ Connection failed: ${e.message}\n`);
    process.exit(1);
  }
}

async function testCity(region, authMethod) {
  const [minLng, minLat, maxLng, maxLat] = region.bbox;
  
  // Use center of bbox with VERY small radius to stay under 0.010 sq deg limit
  // 0.010 sq deg = 0.1 x 0.1 area, so use delta of 0.05 max
  const centerLng = (minLng + maxLng) / 2;
  const centerLat = (minLat + maxLat) / 2;
  const delta = 0.015; // ~1.5km radius, area = 0.03 x 0.03 = 0.0009 sq deg (well under limit)
  
  const smallBbox = [
    centerLng - delta,
    centerLat - delta,
    centerLng + delta,
    centerLat + delta
  ];
  
  const url = `https://graph.mapillary.com/images?bbox=${smallBbox.join(',')}&fields=id,geometry&limit=5&access_token=${MAPILLARY_TOKEN}`;
  
  try {
    const response = await fetch(url);
    const data = await response.json();
    
    if (data.error) {
      // Log first error to debug
      if (region.name === 'Amsterdam, Netherlands') {
        console.log(`\n⚠️  First city error: ${JSON.stringify(data.error)}`);
      }
      return { success: false, count: 0, imageIds: [], error: data.error.message };
    }
    
    if (data.data && data.data.length > 0) {
      const imageIds = data.data.slice(0, 3).map(img => img.id);
      return { success: true, count: data.data.length, imageIds };
    }
    
    return { success: false, count: 0, imageIds: [] };
  } catch (error) {
    return { success: false, count: 0, imageIds: [], error: error.message };
  }
}

async function testAllCities() {
  // Test API connection first and determine which method works
  const authMethod = await testAPIConnection();
  
  const results = {
    working: [],
    failed: []
  };
  
  for (let i = 0; i < regions.length; i++) {
    const region = regions[i];
    process.stdout.write(`[${i + 1}/${regions.length}] Testing ${region.name}... `);
    
    const result = await testCity(region, authMethod);
    
    if (result.success) {
      console.log(`✓ (${result.count} images)`);
      results.working.push({
        city: region.name,
        imageIds: result.imageIds
      });
    } else {
      console.log(`✗ No coverage`);
      results.failed.push(region.name);
    }
    
    // Rate limit: wait 100ms between requests
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  console.log('\n' + '='.repeat(60));
  console.log(`\n✓ Cities with coverage: ${results.working.length}`);
  console.log(`✗ Cities without coverage: ${results.failed.length}\n`);
  
  if (results.failed.length > 0) {
    console.log('Cities to remove (no Mapillary coverage):');
    results.failed.forEach(city => console.log(`  - ${city}`));
    console.log('');
  }
  
  // Save working cities with real image IDs
  const curatedPath = path.resolve(__dirname, 'curated-locations.json');
  fs.writeFileSync(curatedPath, JSON.stringify(results.working, null, 2));
  console.log(`✓ Updated curated-locations.json with ${results.working.length} cities and real image IDs\n`);
  
  // Save failed cities list
  const failedPath = path.resolve(__dirname, 'cities-no-coverage.txt');
  fs.writeFileSync(failedPath, results.failed.join('\n'));
  console.log(`✓ Saved list of cities without coverage to cities-no-coverage.txt\n`);
}

testAllCities().catch(console.error);
