// var aoi = ee.Geometry.Point([-1.996333868560305,37.17255176760791]).buffer({distance: 10000, maxError: 10});
var aoi = Rec;
Map.centerObject(aoi);

var PreFr = ee.DateRange('2026-06-01', '2026-07-01');
var PostFr = ee.DateRange('2026-07-01', '2026-08-01');

var s2 = ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
.filterBounds(aoi)
.filterDate("2026-04-01",'2026-08-01')
.filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20))
.map(function(image) {return image.clip(aoi);});

// Add bands
function addFireIndices(image) {
  var ndvi = image.normalizedDifference(['B8', 'B4']).rename('NDVI');
  var nbr = image.normalizedDifference(['B8', 'B12']).rename('NBR');
  return image.addBands([ndvi, nbr]);
}
var fireImages = s2.map(addFireIndices);

// Map.addLayer(fireImages.filterDate(PostFr), {bands: ['B12', 'B8', 'B4'],  min: 0,  max: 3500}, 'SWIR-NIR-Red Post Fire');
Map.addLayer(fireImages.filterDate(PostFr), {bands: ['B8', 'B4', 'B3'],  min: 0,  max: 3000}, 'Std FCC Post Fire');


var pre_nbr = fireImages.filterDate(PreFr).select("NBR").mean();
var post_nbr = fireImages.filterDate(PostFr).select("NBR").mean();
var dNBR = pre_nbr.subtract(post_nbr).rename('dNBR');
// Map.addLayer(dNBR, {min: -0.5,max: 0.3, palette: ['blue', 'white', 'yellow', 'orange', 'red']}, 'dNBR');

var pre_ndvi = fireImages.filterDate(PreFr).select("NDVI").mean();
var post_ndvi = fireImages.filterDate(PostFr).select("NDVI").mean();
var dNDVI = pre_ndvi.subtract(post_ndvi).rename('dNDVI');
// Map.addLayer(dNDVI, {min: -0.05, max: 0.5,  palette: ['green', 'yellow', 'orange', 'red', 'darkred']}, 'NDVI change');


Export.image.toDrive({
  image: dNBR,
  description: 'dNBR', 
  folder: 'GEE',
  fileNamePrefix: 'dNBR',
  region: aoi,
  scale: 10,    
  maxPixels: 1e13,
  fileFormat: 'GeoTIFF'
});