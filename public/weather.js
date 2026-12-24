(function(root) {
  function insideRing([x,y], ring) {
    let inside = false;
    for (let i=0,j=ring.length-1;i<ring.length;j=i++) {
      const [a,b]=ring[i], [c,d]=ring[j];
      if ((b>y)!==(d>y) && x < (c-a)*(y-b)/(d-b)+a) inside=!inside;
    }
    return inside;
  }
  function covers(alert,point) {
    const xy=[point.lng,point.lat];
    return alert.polygons.some(([outer,...holes])=>insideRing(xy,outer) && !holes.some(h=>insideRing(xy,h)));
  }
  function matches(alert,report) {
    const when = Date.parse(report.createdAt);
    return alert.category===report.category && when>=alert.start && when<alert.end && covers(alert,report);
  }
  function simulation(center,now) {
    const {lng:x,lat:y}=center;
    return [['BBK / MoWaS','emergency'],['Stromnetz Berlin','outage'],['Hochwasserportal','flood']].map(([source,category],i)=>{
      const a=x+(i-1)*.006;
      return {id:category,source,category,start:now-60000,end:now+60000,
        polygons:[[[[a-.01,y-.01],[a+.01,y-.01],[a+.01,y+.01],[a-.01,y+.01],[a-.01,y-.01]]]]};
    });
  }
  const api={covers,matches,simulation};
  if(typeof module!=='undefined') module.exports=api;
  else root.WeatherAreas=api;
})(globalThis);
