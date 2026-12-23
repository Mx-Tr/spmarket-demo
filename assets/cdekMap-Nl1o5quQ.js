import{t as e}from"./index-Bh52URqV.js";import{n as t,t as n}from"./pickupMarkers-BC1Mvajs.js";var r=`<!doctype html>
<html lang="ru">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="referrer" content="origin" />
    <style>
      html,
      body,
      #map {
        width: 100%;
        height: 100%;
        margin: 0;
        overflow: hidden;
      }
      /* markers */
      #map .officePin,
      #map .officeCluster {
        box-sizing: border-box;
        position: absolute;
        left: -18px;
        top: -18px;
        cursor: pointer;
      }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script>
      const send = (type, data) => parent.postMessage({ type, data }, '*')
      let map, group, pin, normal, highlighted
      const shape = { type: 'Circle', coordinates: [0, 0], radius: 18 }
      function init(center, zoom) {
        map = new ymaps.Map(
          'map',
          { center, zoom, controls: [] },
          {
            minZoom: 8,
            maxZoom: 19,
            suppressMapOpenBlock: true,
            yandexMapDisablePoiInteractivity: true,
            restrictMapArea: [
              [center[0] - 0.6, center[1] - 1],
              [center[0] + 0.6, center[1] + 1],
            ],
          },
        )
        const layout = (html) => ymaps.templateLayoutFactory.createClass(html)
        normal = layout('<div class="officePin" data-id="{{ properties.code }}"></div>')
        highlighted = layout('<div class="officePin isSelected" data-id="{{ properties.code }}"></div>')
        group = new ymaps.Clusterer({
          gridSize: 128,
          maxZoom: 17,
          clusterOpenBalloonOnClick: false,
          clusterIconLayout: layout(
            '<div class="officeCluster">{{ properties.geoObjects.length }}</div>',
          ),
          clusterIconShape: shape,
        })
        map.geoObjects.add(group)
        new ResizeObserver(() => map.container.fitToViewport()).observe(document.getElementById('map'))
      }
      function marker(point, active) {
        const mark = new ymaps.Placemark(
          point.coords,
          { code: point.id },
          {
            iconLayout: active ? highlighted : normal,
            iconShape: shape,
            zIndex: active ? 2000 : 1000,
            openBalloonOnClick: false,
          },
        )
        mark.events.add('click', () => send('select', point.id))
        return mark
      }
      function display({ points, selected, center, zoom }) {
        if (!map) init(center, zoom)
        group.removeAll()
        if (pin) map.geoObjects.remove(pin)
        const active = points.find((p) => p.id === selected)
        group.add(points.filter((p) => p !== active).map((p) => marker(p, false)))
        if (active) {
          pin = marker(active, true)
          map.geoObjects.add(pin)
          map.setCenter(active.coords, Math.max(16, map.getZoom()), { duration: 0 })
        } else if (points.length === 1) {
          map.setCenter(points[0].coords, 16, { duration: 0 })
        } else if (points.length > 1 && points.length < 60) {
          map.setBounds(group.getBounds(), { zoomMargin: 40, duration: 0 })
        } else map.setCenter(center, zoom, { duration: 0 })
      }
      window.addEventListener('message', (event) => {
        if (event.source !== parent) return
        const { type, data } = event.data || {}
        try {
          if (type === 'display') display(data)
          if (type === 'zoom' && map) map.setZoom(map.getZoom() + data)
        } catch {
          send('error')
        }
      })
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') send('close')
      })
      const script = document.createElement('script')
      script.src = '__SDK__'
      script.onerror = () => send('error')
      script.onload = () => {
        if (!window.ymaps) return send('error')
        ymaps.ready(
          () => send('ready'),
          () => send('error'),
        )
      }
      document.head.append(script)
    <\/script>
  </body>
</html>
`;function i(i,a,{preview:o,results:s,status:c,close:l},u,d,f){let[p,m,h]=t(d,f),g=new URL(`https://api-maps.yandex.ru/2.1/`);g.searchParams.set(`lang`,`ru_RU`);let _=document.createElement(`iframe`);_.title=`Пункты СДЭК на Яндекс Картах`,_.sandbox.add(`allow-scripts`,`allow-popups`,`allow-popups-to-escape-sandbox`),_.allow=`geolocation 'none'`,_.referrerPolicy=`origin`,_.srcdoc=r.replace(`/* markers */`,n).replace(`__SDK__`,g.href);let v=(e,t)=>_.contentWindow?.postMessage({type:e,data:t},`*`),y=f,b=y.find(e=>e.id===u),x=!1,S;s(y),b&&o(b);function C(){if(!x)return;let e=y.map(({id:e,lat:t,lon:n})=>({id:e,coords:[t,n]}));v(`display`,{points:e,selected:b?.id,center:[p,m],zoom:h})}let w=window.setTimeout(E,15e3);function T(){clearTimeout(w),clearTimeout(S),x=!1,window.removeEventListener(`message`,D),_.remove()}function E(){T(),c(`failed`)}function D(e){if(!_.contentWindow||e.source!==_.contentWindow||e.origin!==`null`)return;let{type:t,data:n}=e.data||{};switch(t){case`ready`:clearTimeout(w),x=!0,C(),c(`ready`);break;case`error`:E();break;case`close`:l();break;case`select`:{let e=y.find(e=>e.id===n);e&&o(e);break}}}return window.addEventListener(`message`,D),i.append(_),{zoom:e=>v(`zoom`,e),search(t){clearTimeout(S),b=void 0,y=t?e(f,t):f,s(y),x&&(S=window.setTimeout(C,t?200:0))},focus(e){clearTimeout(S),b=y.find(t=>t.id===e?.id),C()},remove:T}}export{i as mountMap};