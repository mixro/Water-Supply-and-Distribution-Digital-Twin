# AquaTwin: Water Supply & Distribution Digital Twin

A React + Vite web application that simulates the operations of an urban water utility: treatment plants, pumping
stations, reservoirs, the pipeline network, pressure and flow monitoring, pump energy, leakage detection and demand
forecasting.

> All data is simulated. The network is inspired by the geography of a coastal city supplied from an inland river, but
> it is not an official system of, or endorsed by, any water utility.

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

## Deploy

The repository includes `netlify.toml` (build command, publish folder, SPA redirect and headers) and `public/_redirects`,
so it deploys on Netlify with no extra settings.
