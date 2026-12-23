import{n as e,t}from"./pickupMarkers-BC1Mvajs.js";var n=`<!doctype html>
<html lang="ru">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="referrer" content="no-referrer" />
    <style>
      html,
      body,
      #map,
      #map .ydw-widget,
      #map .widget__wrapper,
      #ydw-map {
        height: 100% !important;
        width: 100% !important;
        margin: 0;
        overflow: hidden !important;
      }
      /* The store owns search, confirmation and zoom. Map attribution stays visible. */
      #map .widget__panel {
        display: none;
      }
      #map .widget__marker-extradition > * {
        display: none;
      }
      /* markers */
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script>
      const send = (type, data) => parent.postMessage({ type, data }, '*')
      const { city, lat, lon, zoom } = document.body.dataset
      const center = [Number(lat), Number(lon)]
      const homeZoom = Number(zoom)
      let map,
        selected = '',
        queryVersion = 0,
        searchTimer,
        refreshTimer,
        request,
        searching = false
      const offices = new Map()

      function hours(schedule) {
        const days = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
        const time = (t) => String(t.hours).padStart(2, '0') + ':' + String(t.minutes).padStart(2, '0')
        const groups = []
        for (let day = 1; day <= 7; day++) {
          const rules =
            schedule?.restrictions?.filter((r) => r.days?.includes(day) && r.time_from && r.time_to) ||
            []
          if (!rules.length) continue
          const value = rules.map((r) => time(r.time_from) + '–' + time(r.time_to)).join(', ')
          const prev = groups.at(-1)
          if (prev?.value === value && prev.end === day - 1) prev.end = day
          else groups.push({ start: day, end: day, value })
        }
        return groups
          .map(({ start, end, value }) => {
            const label =
              start === 1 && end === 7
                ? 'Ежедневно'
                : days[start - 1] + (end === start ? '' : '–' + days[end - 1])
            return label + ' ' + value
          })
          .join(', ')
      }
      const calendar = new Intl.DateTimeFormat('ru-RU', {
        timeZone: 'UTC',
        day: 'numeric',
        month: 'long',
      })
      function closure(p) {
        const closing = Date.parse(p.deactivation_date)
        if (Number.isFinite(closing)) return 'Пункт закроется ' + calendar.format(closing)
        const days = (p.dayoffs || [])
          .map((d) => Date.parse(d.date_utc || d.date))
          .filter(Number.isFinite)
          .sort((a, b) => a - b)
        if (!days.length) return ''
        const spans = []
        for (const day of days) {
          const prev = spans.at(-1)
          if (prev && day - prev.end <= 86400000) prev.end = day
          else spans.push({ start: day, end: day })
        }
        const dates = spans.map(({ start, end }) => calendar.formatRange(start, end))
        return 'Пункт закрыт ' + dates.join(', ')
      }
      function normalize(p) {
        const { locality, street, house, full_address } = p.address || {}
        return {
          id: p.id,
          locality,
          street,
          house,
          full_address,
          lat: p.position?.latitude,
          lon: p.position?.longitude,
          hours: hours(p.schedule),
          closure: closure(p),
        }
      }

      // Only request details for a short page of public IDs visible in the widget.
      // The widget's list endpoint is a prototype dependency, not the production B2B API.
      async function details(ids, signal) {
        const missing = ids.filter((id) => !offices.has(id))
        if (missing.length) {
          const res = await fetch(
            'https://widget-pvz.dostavka.yandex.net/api/b2b/platform/pickup-points/list',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ pickup_point_ids: missing }),
              signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
            },
          )
          if (!res.ok) throw Error()
          for (const p of (await res.json()).points) {
            if (missing.includes(p.id) && p.type === 'pickup_point') offices.set(p.id, normalize(p))
          }
        }
        return ids.map((id) => offices.get(id)).filter(Boolean)
      }

      function highlight() {
        document.querySelectorAll('[data-point-id]').forEach((el) => {
          el.classList.toggle('isSelected', el.dataset.pointId === selected)
        })
      }
      function refresh() {
        clearTimeout(refreshTimer)
        request?.abort()
        if (searching) return
        refreshTimer = setTimeout(async () => {
          const controller = (request = new AbortController())
          const [y, x] = map.getCenter()
          if (!YaDelivery.clusterer?.getGeoObjects) {
            send('pvz:points', [])
            send('pvz:warning', 'Выберите пункт на карте')
            return
          }
          const [[south, west], [north, east]] = map.getBounds()
          const ids = YaDelivery.clusterer
            .getGeoObjects()
            .map((marker) => {
              const [a, b] = marker.geometry.getCoordinates()
              if (a < south || a > north || b < west || b > east) return
              return {
                id: marker.options.get('pointId'),
                distance: (y - a) ** 2 + ((x - b) * Math.cos((y * Math.PI) / 180)) ** 2,
              }
            })
            .filter(Boolean)
            .sort((a, b) => a.distance - b.distance)
            .slice(0, 24)
            .map((p) => p.id)
          try {
            const data = await details(ids, controller.signal)
            if (!controller.signal.aborted) send('pvz:points', data)
          } catch {
            if (!controller.signal.aborted) {
              send('pvz:points', [])
              send('pvz:warning', 'Не удалось получить адреса. Выберите пункт на карте')
            }
          }
        }, 280)
      }

      function clearSelection() {
        document.querySelector('.widget__point-detail-close:not(:disabled)')?.click()
        selected = ''
        highlight()
      }
      function search(value) {
        clearSelection()
        clearTimeout(searchTimer)
        clearTimeout(refreshTimer)
        request?.abort()
        const version = ++queryVersion
        searching = true
        searchTimer = setTimeout(
          async () => {
            try {
              let coords = center
              if (value) {
                const result = await window.ydwmaps.geocode(city + ', ' + value, {
                  results: 1,
                  timeout: 7000,
                })
                if (version !== queryVersion) return
                const object = result.geoObjects.get(0)
                coords = object?.geometry.getCoordinates()
                if (
                  !coords ||
                  Math.abs(coords[0] - center[0]) > 0.42 ||
                  Math.abs(coords[1] - center[1]) > 0.65 ||
                  ['country', 'province', 'locality'].includes(
                    object.properties.get('metaDataProperty.GeocoderMetaData.kind'),
                  )
                ) {
                  send('pvz:points', [])
                  return
                }
              }
              searching = false
              map.setCenter(coords, value ? 14 : homeZoom, { duration: 0 })
              refresh()
            } catch {
              if (version === queryVersion) {
                send('pvz:points', [])
                send('pvz:warning', 'Не удалось найти адрес. Попробуйте ещё раз')
              }
            }
          },
          value ? 420 : 0,
        )
      }

      window.addEventListener('message', async (event) => {
        if (event.source !== parent || !map) return
        const { type, data } = event.data || {}
        if (type === 'start') {
          refresh()
          if (data && !searching) {
            const version = queryVersion
            try {
              const [p] = await details([data], new AbortController().signal)
              if (p && version === queryVersion && !selected) {
                send('pvz:points', [p])
                send('pvz:selected', p)
              }
            } catch {
              send('pvz:warning', 'Не удалось загрузить сохранённый пункт')
            }
          }
        }
        if (type === 'search') search(data.trim())
        if (type === 'focus') {
          queryVersion++
          clearTimeout(searchTimer)
          clearTimeout(refreshTimer)
          request?.abort()
          searching = false
          if (!data || selected !== data.id) clearSelection()
          if (!data) refresh()
          selected = data?.id || ''
          highlight()
          if (data?.lat && data.lon)
            map.setCenter([data.lat, data.lon], Math.max(16, map.getZoom()), { duration: 0 })
        }
        if (type === 'zoom') map.setZoom(map.getZoom() + data)
      })

      document.addEventListener('YaNddWidgetPointSelected', ({ detail }) => {
        selected = detail.id
        const marker = YaDelivery.clusterer
          ?.getGeoObjects()
          .find((m) => m.options.get('pointId') === detail.id)
        const [lat, lon] = marker?.geometry.getCoordinates() || []
        const point = normalize(detail)
        const cached = offices.get(detail.id)
        send('pvz:selected', { ...point, lat, lon, hours: cached?.hours, closure: cached?.closure })
        if (detail.address?.locality !== city) clearSelection()
        else if (!cached) {
          const id = detail.id
          details([id], new AbortController().signal)
            .then(([office]) => {
              if (selected === id && office) send('pvz:selected', office)
            })
            .catch(() => {})
        }
      })
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') send('pvz:close')
      })

      function waitForCity() {
        let enteredCityAt = 0
        const timer = setInterval(() => {
          const instance = window.YaDelivery?.map
          if (!instance?.getCenter) return
          const [y, x] = instance.getCenter()
          enteredCityAt ||= performance.now()
          if (performance.now() - enteredCityAt < 700) return
          if (
            Math.abs(y - center[0]) > 0.001 ||
            Math.abs(x - center[1]) > 0.001 ||
            instance.getZoom() !== homeZoom
          ) {
            instance.setCenter(center, homeZoom, { duration: 0 })
            return
          }
          if (!document.querySelector('[data-point-id], .widget__marker-count')) return
          clearInterval(timer)
          map = instance
          for (const control of [map.controls?.get?.(0), map.controls?.get?.(1)])
            if (control) map.controls.remove(control)
          let group = YaDelivery.clusterer
          map.events.add('boundschange', refresh)
          const observer = new MutationObserver(() => {
            highlight()
            if (group !== YaDelivery.clusterer) {
              group = YaDelivery.clusterer
              refresh()
            }
          })
          observer.observe(document.querySelector('#map'), { childList: true, subtree: true })
          new ResizeObserver(() => map.container.fitToViewport()).observe(document.body)
          send('pvz:loaded')
        }, 100)
      }
      document.addEventListener(
        'YaNddWidgetLoad',
        () => {
          try {
            YaDelivery.createWidget({
              containerId: 'map',
              params: {
                city,
                size: { height: window.innerHeight + 'px', width: '100%' },
                grid_size: 128,
                filter: { type: ['pickup_point'], payment_methods: ['already_paid'] },
                show_select_button: false,
              },
            })
            waitForCity()
          } catch {
            send('pvz:error')
          }
        },
        { once: true },
      )
    <\/script>
    <script
      async
      src="https://widget-pvz.dostavka.yandex.net/widget.js?v=2"
      onerror="send('pvz:error')"
    ><\/script>
  </body>
</html>
`;function r(e,t){let n=`Не удалось получить адрес. Выберите другой пункт`;if(!e||typeof e!=`object`)return n;let r=e;if(typeof r.id!=`string`||!/^[a-z0-9_-]{1,100}$/i.test(r.id)||typeof r.locality!=`string`)return n;if(r.locality.trim()!==t)return`Выберите пункт в городе `+t+` или измените город в оформлении`;let i=``;return typeof r.street==`string`&&r.street.trim()&&typeof r.house==`string`&&r.house.trim()?i=r.street.trim()+`, `+r.house.trim():typeof r.full_address==`string`&&r.full_address.startsWith(t+` `)&&(i=r.full_address.slice(t.length).trim()),!i||i.length>240?n:{id:r.id,city:t,address:i}}function i(e,t){let n=r(e,t);if(typeof n==`string`)return n;let{lat:i,lon:a,hours:o,closure:s}=e;return{id:n.id,address:n.address,metro:``,closure:typeof s==`string`?s.slice(0,160):``,hours:typeof o==`string`?o.slice(0,200):``,lat:typeof i==`number`&&Number.isFinite(i)?i:void 0,lon:typeof a==`number`&&Number.isFinite(a)?a:void 0}}function a(r,a,o,s,c,l){let[u,d,f]=e(c,l),p=a.replaceAll(`&`,`&amp;`).replaceAll(`"`,`&quot;`).replaceAll(`<`,`&lt;`),m=document.createElement(`iframe`);m.title=`Пункты выдачи на Яндекс Картах`,m.sandbox.add(`allow-scripts`,`allow-forms`),m.allow=`geolocation 'none'`,m.referrerPolicy=`no-referrer`,m.inert=!0,m.srcdoc=n.replace(`/* markers */`,t).replace(`<body>`,`<body data-city="${p}" data-lat="${u}" data-lon="${d}" data-zoom="${f}">`);function h(e){let t=i(e,a);return typeof t!=`string`&&t.lat!=null&&t.lon!=null&&(Math.abs(t.lat-u)>.6||Math.abs(t.lon-d)>1)?`Выберите пункт ближе к указанному городу`:t}let g=(e,t)=>m.contentWindow?.postMessage({type:e,data:t},`*`),_=window.setTimeout(v,15e3);function v(){window.clearTimeout(_),m.remove(),o.status(`failed`)}function y(e){if(!m.contentWindow||e.source!==m.contentWindow||e.origin!==`null`)return;let{type:t,data:n}=e.data||{};switch(t){case`pvz:loaded`:window.clearTimeout(_),m.inert=!1,o.status(`ready`),g(`start`,s);break;case`pvz:error`:v();break;case`pvz:close`:o.close();break;case`pvz:warning`:o.warning(String(n).slice(0,160));break;case`pvz:points`:if(Array.isArray(n)){let e=n.slice(0,40).map(e=>h(e)).filter(e=>typeof e!=`string`);o.results(e)}break;case`pvz:selected`:{let e=h(n);typeof e==`string`?o.warning(e):o.preview(e);break}}}return window.addEventListener(`message`,y),r.append(m),{search:e=>g(`search`,e),focus:e=>g(`focus`,e&&{id:e.id,lat:e.lat,lon:e.lon}),zoom:e=>g(`zoom`,e),remove(){window.clearTimeout(_),window.removeEventListener(`message`,y),m.remove()}}}export{a as mountMap};