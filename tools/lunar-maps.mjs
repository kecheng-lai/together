// Optional offline conversion only. Run next to sharp with the two NASA TIFFs.
// node lunar-maps.mjs /path/to/together/public/lunar
import sharp from 'sharp'
import {join} from 'node:path'
const output=process.argv[2]
const color='lroc_color_16bit_srgb_4k.tif'
for(const size of [512,2048,4096]){
  await sharp(color).resize(size).toColourspace('srgb').webp({quality:size===512?89:93})
    .toFile(join(output,'color-'+size+'.webp'))
}
for(const width of [2048,4096]){
  const height=width/2
  const buffer=await sharp('ldem_16_uint.tif').resize(width,height).toColourspace('grey16')
    .raw({depth:'ushort'}).toBuffer()
  const data=new Uint16Array(buffer.buffer,buffer.byteOffset,width*height)
  const out=Buffer.alloc(width*height*3)
  const kmPerPixel=2*Math.PI*1737.4/width
  const encode=x=>Math.round(Math.max(0,Math.min(255,128+127*x)))
  for(let y=0;y<height;y++){
    const parallel=Math.max(.045,Math.sin(Math.PI*(y+.5)/height))
    for(let x=0;x<width;x++){
      const i=y*width+x
      const east=data[x===width-1?i-width+1:i+1],west=data[x===0?i+width-1:i-1]
      const north=data[y===0?i:i-width],south=data[y===height-1?i:i+width]
      // Tangent-space normal (east, north, outward); store XY and elevation.
      // LOLA unsigned units = 0.5 m, with an offset of 10 km.
      const a=(west-east)/(4000*kmPerPixel*parallel),b=(south-north)/(4000*kmPerPixel)
      const norm=Math.hypot(a,b,1)
      out[i*3]=encode(a/norm)
      out[i*3+1]=encode(b/norm)
      out[i*3+2]=encode((data[i]-20000)/24000)
    }
  }
  await sharp(out,{raw:{width,height,channels:3}}).webp({lossless:true,effort:5})
    .toFile(join(output,'terrain-'+width+'.webp'))
}
