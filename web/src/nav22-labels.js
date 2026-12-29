// UI words stay out of the numerical state. English, 简体中文, español.
const rows={
 lab:['Orbital lab','轨道实验室','Laboratorio orbital'],
 system:['Earth–Moon','地月系统','Tierra y Luna'],
 moon:['Lunar survey','月面选址','Estudio lunar'],
 earth:['Earth track','地球星下点轨迹','Traza terrestre'],
 study:['Parking orbit study','停泊轨道推演','Órbita de estudio'],
 plan:['Planned ignition','计划点火','Encendido previsto'],
 snapshot:['Flight sample','飞行采样','Muestra de vuelo'],
 forecast:['Prediction only','仅供预测','Solo predicción'],
 first:['Starting fuel','起始燃料','Carga inicial'],
 left:['Fuel left','剩余燃料','Combustible final'],
 closest:['Min. lunar altitude','最近月面高度','Altitud lunar mín.'],
 total:['Used Δv','已用 Δv','Δv gastado'],
 chart:['Change view','切换视图','Cambiar vista'],
 rotate:['Rotate','旋转','Girar'],
 tilt:['Tilt','俯仰','Inclinar'],
 burn:['Edit burn','选择点火','Editar maniobra'],
 when:['Burn B delay','点火 B 延时','Demora de B'],
 brake:['Earth braking','地球制动','Freno terrestre'],
 on:['On · 500 km','开启 · 500 km','Activo · 500 km'],
 continue:['Finish burn C','继续制动 C','Completar C'],
 paid:['Completed in flight','已在飞行中完成','Hecho en vuelo'],
 overlap:['Conflicting burns','点火时间冲突','Impulsos solapados'],
 off:['Off · direct','关闭 · 直接返回','Sin freno'],
 step:['Increment','调整步长','Incremento'],
 axis:['Second axis','第二轴','Segundo eje'],
 normal:['Normal','法向','Normal'],
 radial:['Radial','径向','Radial'],
 inPlane:['In-plane','平面内','En el plano'],
 dv:['Along','切向','Tangencial'],
 tli:['Injection','注入','Inyección'],
 baseline:['Reset burns','复原点火参数','Restablecer impulsos'],
 same:['Keep fuel load','保留燃料设定','Conservar la carga'],
 fuel:['Study load','推演燃料','Carga de prueba'],
 fixed:['Flight fuel locked','飞行燃料已锁定','Carga de vuelo fija'],
 near:['Near side','月球正面','Cara visible'],
 far:['Far side','月球背面','Cara oculta'],
 polar:['South pole','南极','Polo sur'],
 custom:['Custom','自选','Personalizado'],
 preset:['Choose site','选择地点','Elegir sitio'],
 pass:['Use subpoint','选星下点','Usar punto inferior'],
 focus:['Center on','视图居中','Centrar en'],
 target:['Target','目标','Objetivo'],
 lat:['Latitude','纬度','Latitud'],
 lon:['Longitude','经度','Longitud'],
 stale:['Flight data changed. Reopen the lab.','飞行数据已变动，请重新打开实验室。','Los datos han cambiado. Vuelve a abrir el laboratorio.'],
 outside:['Outside the vacuum flight segment','不在真空飞行段内','Fuera del tramo de vuelo en el vacío'],
 invalid:['Invalid study input','推演参数无效','Datos de estudio no válidos'],
 axisError:['Burn frame undefined','无法确定点火方向','Dirección indeterminada'],
 numeric:['Integration stopped','积分中止','Integración detenida'],
 limit:['Calculation limit','已达计算上限','Límite de cálculo'],
 horizon:['Forecast ended in space','预测终点仍在太空','La proyección acaba en el espacio'],
 miss:['Missed entry','未进入大气层','Sin reentrada'],
 impact:['Lunar impact','撞击月面','Impacto lunar'],
 corridor:['120 km · brake geometry only','120 km · 仅制动几何条件符合','120 km · solo geometría de frenado'],
 direct:['120 km · direct, heat untested','120 km · 直接返回，未验证热载荷','120 km · sin prueba térmica'],
 failed:['120 km · outside corridor','120 km · 不在走廊内','120 km · fuera del corredor'],
 dry:['Fuel exhausted','燃料耗尽','Sin combustible'],
 reserve:['Below reserve','低于储备','Reserva insuficiente'],
 noBrake:['No braking solution','无可行制动方案','Sin solución de frenado'],
 noCrew:['Free return · ideal pointing','自由返回 · 理想指向','Retorno libre · orientación ideal'],
 noLanding:['No atmospheric or runway guidance','不含大气层或跑道引导','Sin guiado atmosférico ni de pista'],
 noSite:['Target only · no descent command','仅选址 · 不执行降落','Objetivo sin orden de descenso'],
 earthBody:['Earth','地球','Tierra'],
 moonBody:['Moon','月球','Luna'],
 close:['Closest pass','最近点','Paso más cercano'],
 altitude:['Altitude','高度','Altitud'],
 subpoint:['At closest pass','最近点下方','Punto bajo el paso'],
 toSite:['Surface arc to target','至目标的月面弧长','Arco al objetivo'],
 visible:['Earth visible','可见地球','Tierra visible'],
 hidden:['Earth obscured','地球被遮挡','Tierra oculta'],
 uncharted:['No terrain survey','地形未知','Terreno sin estudiar'],
 rock:['Obstacle','障碍物','Obstáculo'],
 slope:['Slope risk','坡度过大','Riesgo por pendiente'],
 clear:['Surveyed slope','勘测坡度','Pendiente medida'],
 grid:['Relative grid · arbitrary meridian','相对网格 · 假定零经线','Retícula relativa · meridiano supuesto'],
 mapped:['Launch frame · Earth rotating','发射参考系 · 地球自转','Marco de salida · Tierra en rotación'],
 arc:['Surface arc to KDFW','至 KDFW 地表弧长','Arco terrestre a KDFW'],
 inbound:['Entry at 120 km','120 km 再入点','Reentrada a 120 km'],
 final:['End of prediction','预测终点','Fin de la predicción'],
 energy:['Earth energy at A cutoff','点火 A 结束时地心比能','Energía terrestre tras A'],
 initialEnergy:['Initial Earth energy','起始地心比能','Energía terrestre inicial'],
 tiltA:['Orbit tilt','轨道倾角','Inclinación orbital'],
 leftDv:['Remaining Δv','剩余 Δv','Δv restante'],
 margin:['Reserve margin','储备余量','Margen de reserva'],
 gate:['Speed and entry angle','速度与再入角','Velocidad y ángulo'],
 burnC:['C · Earth brake','C · 地球制动','C · Freno terrestre'],
 engine:['Δv  ·  Set → delivered  (m/s)','Δv  ·  计划 → 实际推演  (m/s)','Δv  ·  Orden → aplicado  (m/s)'],
 unlit:['No burn','未点火','Sin encendido'],
 unflown:['Unreached','未到达','Sin ejecutar'],
 airless:['Vacuum · moving Moon','真空 · 运动中的月球','Vacío · Luna en movimiento'],
 coast:['Forecast','预测航迹','Trayectoria'],
 fire:['Burn','点火','Impulso'],
 track:['Ground track','星下点轨迹','Traza'],
 height:['True scale','等比例','Escala real'],
 future:['Projection span','预测时长','Duración prevista'],
 farHemisphere:['Far hemisphere','背向视角','Hemisferio opuesto']
};
export const say22=(lang,key)=>rows[key]?.[lang==='zh-Hans'?1:lang==='es'?2:0]??key;
export const num22=(n,d=0)=>Number.isFinite(n)?(Math.abs(n)<.5*10**-d?0:n).toFixed(d):'—';
export const dist22=m=>!Number.isFinite(m)?'—':Math.abs(m)<1000?num22(m,1)+' m':num22(m/1000,Math.abs(m)<1e6?1:0)+' km';
export const angle22=(n,d=1)=>num22(n,d)+'°';
export const mass22=m=>num22(m)+' kg';
export const elapsed22=t=>{
 const a=Math.floor(Math.abs(t));
 return (t<0?'−':'+')+[Math.floor(a/3600),Math.floor(a/60)%60,a%60].map(n=>String(n).padStart(2,'0')).join(':');
};
export function status22(f){
 if(f.reason)return f.reason;
 if(f.stop==='axis')return 'axisError';
 if(f.stop==='impact'||f.stop==='limit'||f.stop==='numeric')return f.stop;
 if(f.dry)return 'dry';
 if(f.missed)return 'noBrake';
 if(f.stop!=='entry')return f.stop;
 if(f.reserveMargin< -1e-6)return 'reserve';
 return f.corridor?'corridor':f.direct?'direct':'failed';
}
