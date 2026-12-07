import React, { useEffect, useMemo, useRef } from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { colors } from '../theme/theme';
import { Coordenadas } from '../lib/mapas';
import { LEAFLET_CSS, LEAFLET_JS } from '../lib/leafletBundle';

interface Props {
  centro: Coordenadas;
  pin: Coordenadas | null;
  zoom?: number;
  editable?: boolean; // tocar el mapa o arrastrar el pin lo mueve
  onCambiarPin?: (c: Coordenadas) => void;
  onToque?: () => void; // en modo solo lectura, al tocar el mapa
  style?: StyleProp<ViewStyle>;
}

// Mapa de OpenStreetMap (Leaflet, incluido en la app, dentro de un WebView). No necesita clave de Google ni cuenta
// de facturación. La atribución "© OpenStreetMap" es obligatoria por su licencia.
// Los mosaicos se piden con el Referer del backend, como pide la política de uso de OSM.
const BASE_URL = 'https://cg-food-production.up.railway.app/';

export function htmlMapa(centro: Coordenadas, pin: Coordenadas | null, zoom: number, editable: boolean) {
  const interaccion = editable
    ? ''
    : 'dragging:false,touchZoom:false,doubleClickZoom:false,scrollWheelZoom:false,boxZoom:false,keyboard:false,';
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>${LEAFLET_CSS}</style>
<script>${LEAFLET_JS}</script>
<style>
html,body,#m{margin:0;height:100%;width:100%;background:#EDEAE6}
.pin{width:30px;height:42px}
.leaflet-control-attribution{font-size:9px}
#err{display:none;position:absolute;inset:0;align-items:center;justify-content:center;font:13px sans-serif;color:#666;text-align:center;padding:16px}
</style></head><body><div id="m"></div><div id="err">No se pudo cargar el mapa. Revisa tu conexión.</div>
<script>
function enviar(o){window.ReactNativeWebView.postMessage(JSON.stringify(o))}
if(!window.L){document.getElementById('err').style.display='flex';}
else{
var mapa=L.map('m',{${interaccion}zoomControl:${editable},attributionControl:true}).setView([${centro.lat},${centro.lng}],${zoom});
mapa.attributionControl.setPrefix(false);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(mapa);
var icono=L.divIcon({className:'',iconSize:[30,42],iconAnchor:[15,42],html:'<svg class="pin" viewBox="0 0 30 42"><path d="M15 0C6.7 0 0 6.6 0 14.8 0 26 15 42 15 42s15-16 15-27.2C30 6.6 23.3 0 15 0z" fill="${colors.primary}" stroke="#fff" stroke-width="2"/><circle cx="15" cy="15" r="5.5" fill="#fff"/></svg>'});
var marcador=null;
function ponerPin(lat,lng,centrar){
  if(!marcador){marcador=L.marker([lat,lng],{icon:icono,draggable:${editable}}).addTo(mapa);
    marcador.on('dragend',function(){var p=marcador.getLatLng();enviar({tipo:'pin',lat:p.lat,lng:p.lng})});}
  else marcador.setLatLng([lat,lng]);
  if(centrar)mapa.setView([lat,lng],Math.max(mapa.getZoom(),${zoom}));
}
${pin ? `ponerPin(${pin.lat},${pin.lng},false);` : ''}
mapa.on('click',function(e){
  ${editable ? "ponerPin(e.latlng.lat,e.latlng.lng,false);enviar({tipo:'pin',lat:e.latlng.lat,lng:e.latlng.lng});" : "enviar({tipo:'toque'});"}
});
}
</script></body></html>`;
}

export default function MapaOSM({ centro, pin, zoom = 17, editable = false, onCambiarPin, onToque, style }: Props) {
  const ref = useRef<WebView>(null);
  const ultimoDelMapa = useRef<Coordenadas | null>(pin);
  // El HTML se arma una sola vez; los cambios de pin posteriores se mandan por JavaScript.
  const fuente = useMemo(() => ({ html: htmlMapa(centro, pin, zoom, editable), baseUrl: BASE_URL }), []); // eslint-disable-line react-hooks/exhaustive-deps

  // Si el pin cambió desde fuera (ej. botón de GPS), se mueve y se centra el mapa.
  useEffect(() => {
    if (!pin) return;
    const u = ultimoDelMapa.current;
    if (u && u.lat === pin.lat && u.lng === pin.lng) return;
    ultimoDelMapa.current = pin;
    ref.current?.injectJavaScript(`window.ponerPin && ponerPin(${pin.lat},${pin.lng},true); true;`);
  }, [pin?.lat, pin?.lng]);

  const alMensaje = (e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data);
      if (m.tipo === 'pin') {
        const c = { lat: m.lat, lng: m.lng };
        ultimoDelMapa.current = c;
        onCambiarPin?.(c);
      } else if (m.tipo === 'toque') onToque?.();
    } catch {
      // mensaje desconocido: se ignora
    }
  };

  return (
    <WebView
      ref={ref}
      source={fuente}
      originWhitelist={['*']}
      onMessage={alMensaje}
      style={[styles.mapa, style]}
      scrollEnabled={false}
      overScrollMode="never"
      setBuiltInZoomControls={false}
      javaScriptEnabled
      // Los enlaces de la atribución se abren fuera, no dentro del mapa.
      setSupportMultipleWindows={false}
      onShouldStartLoadWithRequest={(r) => r.url === BASE_URL || r.url.startsWith('about:') || r.url.startsWith('data:')}
    />
  );
}

const styles = StyleSheet.create({
  mapa: { flex: 1, backgroundColor: colors.border },
});
