// 악기/장르 인식: 구글 YAMNet(Apache-2.0)을 8비트로 줄인 yamnet.json(base64) 을 TensorFlow.js 로 돌린다.
// 1초 조각마다 소리 종류 521가지의 확률이 나오고, 그걸 모아 무대 장르와 게스트 악기를 정한다.
(function(){
const LAYERS=[{n: "c1", shape: [3, 3, 1, 32], ch: 3, o: 0},
{n: "d2", shape: [3, 3, 32, 1], ch: 2, o: 544},
{n: "p2", shape: [1, 1, 32, 64], ch: 3, o: 1088},
{n: "d3", shape: [3, 3, 64, 1], ch: 2, o: 3648},
{n: "p3", shape: [1, 1, 64, 128], ch: 3, o: 4736},
{n: "d4", shape: [3, 3, 128, 1], ch: 2, o: 13952},
{n: "p4", shape: [1, 1, 128, 128], ch: 3, o: 16128},
{n: "d5", shape: [3, 3, 128, 1], ch: 2, o: 33536},
{n: "p5", shape: [1, 1, 128, 256], ch: 3, o: 35712},
{n: "d6", shape: [3, 3, 256, 1], ch: 2, o: 70528},
{n: "p6", shape: [1, 1, 256, 256], ch: 3, o: 74880},
{n: "d7", shape: [3, 3, 256, 1], ch: 2, o: 142464},
{n: "p7", shape: [1, 1, 256, 512], ch: 3, o: 146816},
{n: "d8", shape: [3, 3, 512, 1], ch: 2, o: 281984},
{n: "p8", shape: [1, 1, 512, 512], ch: 3, o: 290688},
{n: "d9", shape: [3, 3, 512, 1], ch: 2, o: 556928},
{n: "p9", shape: [1, 1, 512, 512], ch: 3, o: 565632},
{n: "d10", shape: [3, 3, 512, 1], ch: 2, o: 831872},
{n: "p10", shape: [1, 1, 512, 512], ch: 3, o: 840576},
{n: "d11", shape: [3, 3, 512, 1], ch: 2, o: 1106816},
{n: "p11", shape: [1, 1, 512, 512], ch: 3, o: 1115520},
{n: "d12", shape: [3, 3, 512, 1], ch: 2, o: 1381760},
{n: "p12", shape: [1, 1, 512, 512], ch: 3, o: 1390464},
{n: "d13", shape: [3, 3, 512, 1], ch: 2, o: 1656704},
{n: "p13", shape: [1, 1, 512, 1024], ch: 3, o: 1665408},
{n: "d14", shape: [3, 3, 1024, 1], ch: 2, o: 2197888},
{n: "p14", shape: [1, 1, 1024, 1024], ch: 3, o: 2215296},
{n: "fc", shape: [1024, 521], ch: 1, o: 3272064}];
const STRIDE={1:2,3:2,5:2,7:2,13:2};
// 장르별로 참고하는 소리 종류(YAMNet 번호)와 비중, PRIOR 는 보통 음악에서의 평균 확률
const W={"rock": {"214": 1, "219": 0.7, "220": 0.4, "217": 0.6, "260": 0.4, "218": 0.3, "157": 0.3, "136": 0.4},
"metal": {"215": 1.3, "216": 0.8, "275": 0.4, "217": 0.2, "218": 0.3, "136": 0.2},
"pop": {"211": 0.9, "221": 0.7, "24": 0.3, "222": 0.4, "269": 0.2, "231": 0.2, "260": 0.2, "255": 0.1},
"acoustic": {"138": 0.4, "135": 0.3, "224": 0.8, "228": 0.4, "141": 0.3, "226": 0.4, "139": 0.4, "273": 0.3, "144": 0.2, "272": 0.2},
"jazz": {"230": 1, "192": 0.5, "225": 0.4, "246": 0.6, "190": 0.2, "180": 0.2, "148": 0.2, "189": 0.3, "134": 0.15},
"funk": {"227": 0.7, "231": 0.7, "223": 0.9, "258": 0.4, "252": 0.2, "251": 0.15},
"hiphop": {"212": 1.2, "31": 0.9, "213": 0.3, "210": 0.3, "0": 0.2},
"edm": {"234": 0.5, "235": 0.6, "236": 0.6, "240": 0.5, "242": 0.5, "239": 0.4, "238": 0.3, "237": 0.3},
"orchestra": {"232": 1, "179": 0.7, "184": 0.4, "185": 0.4, "186": 0.3, "181": 0.2, "233": 0.4, "155": 0.3, "188": 0.2},
"gugak": {"255": 0.5, "259": 0.6, "145": 0.7, "143": 0.4, "229": 0.3, "256": 0.3, "205": 0.1, "228": 0.2}};
const BIAS={"rock": 0, "metal": -0.2, "pop": 0.0, "acoustic": 0, "jazz": 0, "funk": -0.1, "hiphop": 0, "edm": -0.3, "orchestra": 0, "gugak": -0.9};
const PRIOR={"0": 0.00182, "24": 0.00957, "25": 0.00027, "31": 0.00087, "132": 0.85807, "134": 0.00429, "135": 0.00416, "136": 0.00112, "137": 0.00095, "138": 0.00169, "139": 0.00062, "140": 0.00022, "141": 0.00205, "143": 6e-05, "144": 0.00033, "145": 0.00025, "148": 0.00104, "150": 0.00031, "153": 0.00089, "155": 0.00036, "157": 0.0017, "164": 5e-05, "179": 0.00192, "180": 0.00109, "181": 0.00029, "182": 0.00062, "184": 0.00201, "185": 0.00041, "186": 0.00145, "188": 0.00082, "189": 0.00067, "190": 0.00127, "191": 0.0003, "192": 0.00102, "194": 0.00017, "203": 0.00027, "204": 0.00029, "205": 0.0001, "210": 0.00019, "211": 0.0039, "212": 0.00157, "213": 0.00012, "214": 0.00342, "215": 0.00079, "216": 0.00124, "217": 0.00099, "218": 0.00101, "219": 0.00266, "220": 0.00092, "221": 0.0037, "222": 0.00309, "223": 0.0027, "224": 0.00276, "225": 0.00118, "226": 0.00066, "227": 0.00423, "228": 0.00066, "229": 0.00066, "230": 0.00359, "231": 0.00151, "232": 0.00124, "233": 0.00034, "234": 0.0015, "235": 0.00067, "236": 0.00062, "237": 0.00061, "238": 0.00026, "239": 0.00049, "240": 0.00036, "242": 0.00015, "246": 0.00355, "251": 0.00125, "252": 0.00073, "255": 0.00138, "256": 0.0001, "258": 0.00162, "259": 0.00045, "260": 0.00301, "269": 0.00149, "272": 0.00049, "273": 0.00178, "275": 0.0002, "494": 0.00019};
const GENRES=Object.keys(W);
let net=null,loading=null;
async function load(){
  if(net)return net;
  return loading||(loading=(async()=>{
    await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js';s.onload=ok;s.onerror=()=>no(Error('tfjs'));document.head.append(s)});
    const r=await fetch('yamnet.json');if(!r.ok)throw Error('model');
    const b=Uint8Array.from(atob((await r.json())[0]),c=>c.charCodeAt(0)).buffer;await tf.ready();
    const T={};
    for(const l of LAYERS){
      const size=l.shape.reduce((a,c)=>a*c),ch=l.shape[l.ch],m=new Float32Array(b,l.o,ch),bias=new Float32Array(b,l.o+4*ch,ch),q=new Int8Array(b,l.o+8*ch,size),w=new Float32Array(size);
      const inner=l.shape.slice(l.ch+1).reduce((a,c)=>a*c,1);
      for(let i=0;i<size;i++)w[i]=q[i]*m[(i/inner|0)%ch];
      T[l.n]=[tf.tensor(w,l.shape),tf.tensor1d(bias)];
    }
    net=x=>tf.tidy(()=>{
      let y=tf.relu(tf.add(tf.conv2d(x,T.c1[0],2,'same'),T.c1[1]));
      for(let i=2;i<=14;i++){y=tf.relu(tf.add(tf.depthwiseConv2d(y,T['d'+i][0],STRIDE[i]||1,'same'),T['d'+i][1]));y=tf.relu(tf.add(tf.conv2d(y,T['p'+i][0],1,'same'),T['p'+i][1]))}
      return tf.sigmoid(tf.add(tf.matMul(tf.mean(y,[1,2]),T.fc[0]),T.fc[1]));
    });
    return net;
  })().catch(e=>{loading=null;throw e}));
}
const fft=DSP.makeFFT(512),win=DSP.hann(400);
const mel=(()=>{const h=f=>1127*Math.log(1+f/700),a=h(125),b=h(7500),d=(b-a)/65,M=[];
  for(let k=0;k<64;k++){const lo=a+k*d,c=lo+d,hi=c+d,r=[];for(let i=1;i<=256;i++){const m=h(i*31.25),v=Math.min((m-lo)/d,(hi-m)/d);if(v>0)r.push([i,v])}M.push(r)}return M})();
const PATCH=15600; // 0.975초
function patch(x,off,out,o){for(let f=0;f<96;f++){const m=fft(x,off+f*160,win);for(let k=0;k<64;k++){let s=0;for(const[i,v]of mel[k])s+=m[i]*v;out[o++]=Math.log(s+.001)}}}
// starts: 조각 시작 위치(샘플) 목록 -> 조각마다 521개 점수
async function listen(x,starts){
  await load();const n=starts.length,p=new Float32Array(n*6144);starts.forEach((s,i)=>patch(x,Math.max(0,s),p,i*6144));
  const t=tf.tensor4d(p,[n,96,64,1]),y=net(t),d=await y.data();t.dispose();y.dispose();
  return starts.map((_,i)=>d.slice(i*521,(i+1)*521));
}
const mean=l=>{const m=new Float32Array(521);for(const s of l)for(let i=0;i<521;i++)m[i]+=s[i]/l.length;return m};
function scores(s){const r={};for(const g of GENRES){let a=0,w=0;for(const i in W[g]){a+=W[g][i]*Math.log((s[i]+.002)/(PRIOR[i]+.002));w+=W[g][i]}r[g]=a/Math.pow(w,.75)+BIAS[g]}return r}
const best=r=>GENRES.reduce((a,b)=>r[b]>r[a]?b:a);
self.AI={load,listen,mean,scores,best,GENRES,PATCH,PRIOR};
})();
