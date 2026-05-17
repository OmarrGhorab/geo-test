# GeoGuess Server

## Testing City Coverage

Some cities may not have Mapillary street view coverage. To test which cities work and automatically update your curated locations with real image IDs:

```bash
cd server
node test-coverage.js
```

This will:
1. ✓ Test all 172 cities for Mapillary coverage
2. ✓ Automatically update `curated-locations.json` with **real image IDs** from working cities
3. ✓ Create `cities-no-coverage.txt` with cities that need to be removed
4. ✓ Show you exactly which cities work and which don't

### After Running the Test

1. **Remove cities without coverage** from `src/lib/constants.ts` (listed in `cities-no-coverage.txt`)
2. **Restart your server** to use the updated curated locations with real image IDs

## Why Some Cities Fail

Mapillary coverage depends on:
- User-contributed street view photos
- Some regions (especially Middle East, Africa, parts of Asia) have limited coverage
- Even major cities might have sparse coverage if few users have uploaded photos

## Improved Fallback System

The server now has a **5-tier fallback strategy**:

1. **Curated locations** - Pre-tested image IDs (fastest)
2. **Random sampling** - 2km, 5km, 10km radius searches
3. **Full bbox with pano filter** - Search entire city for panoramas
4. **Full bbox without filter** - Accept any image type
5. **Graceful failure** - Clear error message to try different city

This means even cities with sparse coverage should work most of the time!

## Manual Testing

To manually test a specific city:

1. Start a party game
2. Select the city
3. Check server console logs for:
   - `✓ Found pano at Xkm radius` - Success!
   - `❌ No images found in bbox` - No coverage

4. If successful, the logs will show the image ID used:
   ```
   ✓ Base image selected: 1234567890 at 33.5123, -112.0456
   ```

5. Copy that image ID to `curated-locations.json` for that city

## Server Logs Explained

- `✓` = Success
- `✗` = Failed, trying next fallback
- `❌` = Complete failure, no coverage
