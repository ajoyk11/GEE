var aoi = ee.FeatureCollection('projects/ajoyiirs/assets/rainfall_IMD_Grid_Location_Changthang');
Map.addLayer(aoi);
Map.centerObject(aoi);

// Get 8-day GPP data (unit: gC m-2 d-1)
var img = ee.ImageCollection("CAS/IGSNRR/PML/V2_v018")
  .filterBounds(aoi)
  .filterDate('2000-01-01', '2025-01-01')
  .select('GPP');

// Create monthly means
var months = ee.List.sequence(0, ee.Date('2025-01-01').difference(ee.Date('2000-01-01'), 'month').subtract(1));

var monthlyGPP = ee.ImageCollection.fromImages(
  months.map(function(m) {
    var date = ee.Date('2000-01-01').advance(m, 'month');
    var start = date;
    var end = date.advance(1, 'month');

    // Filter images that fall within this month
    var filtered = img.filterDate(start, end);
    var count = filtered.size();

    // Mean of all 8-day GPP values x 30 = monthly total
    return ee.Image(
      ee.Algorithms.If(
        count.gt(0),
        // .unmask(0) removed: masked pixels stay masked (NaN)
        filtered.mean().multiply(30).rename('GPP').setDefaultProjection('EPSG:4326', null, 500),
        // empty month -> fully masked (NaN)
        ee.Image.constant(0).selfMask().rename('GPP').setDefaultProjection('EPSG:4326', null, 500)
      )
    ).set('system:time_start', date.millis())
     .set('month', date.format('YYYY-MM'));
  })
);

// Rescale to 0.25 degree and extract
var extracted = monthlyGPP.map(function(img) {
  var month = img.get('month');
  var rescaled = img.reduceResolution({
    reducer: ee.Reducer.mean(),
    maxPixels: 10240
  }).reproject({
    crs: 'EPSG:4326',
    scale: 27750
  });

  return rescaled.reduceRegions({
    collection: aoi,
    reducer: ee.Reducer.first(),
    scale: 27750
  }).map(function(f) {
    return f.set(month, f.get('first')).set('system:index', null).set('first', null);
  });
}).flatten();

// Pivot to wide format
var result = extracted.distinct('grid').map(function(f) {
  var grid = f.get('grid');
  var features = extracted.filter(ee.Filter.eq('grid', grid));
  return features.iterate(function(feat, base) {
    return ee.Feature(base).set(ee.Feature(feat).toDictionary());
  }, ee.Feature(null, {grid: grid}));
});

print(result.limit(5));

// Explicit column list so missing months are not dropped from the CSV
var cols = ['grid'];
for (var y = 2000; y <= 2024; y++) {
  for (var mo = 1; mo <= 12; mo++) {
    cols.push(y + '-' + (mo < 10 ? '0' + mo : mo));
  }
}

Export.table.toDrive({
  collection: ee.FeatureCollection(result),
  description: 'GPP_Monthly_mean30_025D_Changthang_IMD_V2_allNaN',
  fileFormat: 'CSV',
  selectors: cols
});
