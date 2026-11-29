# AeroVista — Global Weather Intelligence

A responsive web app starter with an interactive 3D globe, worldwide place search, current conditions, hourly and 7-day forecasts, and an AI weather assistant.

## Stack
- React + Vite
- `globe.gl` for the interactive Earth
- Open-Meteo Forecast + Geocoding APIs for global weather data
- Express + OpenAI Responses API for the AI assistant

## Run locally
1. Install Node.js 20 or newer.
2. In this folder, run `npm install`.
3. Copy `.env.example` to `.env`.
4. Add your OpenAI API key to `.env` to enable AI chat. Keep it server-side; never add it to frontend code.
5. Run `npm run dev`.
6. Open `http://localhost:5173`.

The weather dashboard works without an OpenAI key. The AI chat requires a valid API key and may incur API usage charges.

## Features
- Drag to rotate and zoom the globe; click the globe to load a coordinate.
- Search for a city or place and select a result.
- Current temperature, feels-like temperature, humidity, wind, pressure and precipitation.
- Hourly chart and 7-day outlook.
- AI assistant receives the selected location and a small weather-data snapshot.

## Important limitations
- Forecasts are model estimates, not guarantees. “Rain outlook” is a simple signal from hourly precipitation probability, not a proprietary storm prediction model.
- This starter does not yet include official severe-weather alerts, radar mosaics, lightning detection, or a verified storm-track system. Add trusted national meteorological alert feeds before presenting it as an emergency-warning product.
- Clicking the globe selects a coordinate; reverse geocoding is not yet implemented for those clicks.
- Open-Meteo's free hosted API is intended for non-commercial use and requires attribution. Review its current terms before public/commercial deployment.
- For production, add rate limiting, request validation, monitoring, caching, and a restrictive CORS origin.

## API references
- Open-Meteo forecast docs: https://open-meteo.com/en/docs
- Open-Meteo geocoding: https://open-meteo.com/en/docs/geocoding-api
- OpenAI Responses API: https://developers.openai.com/api/reference/resources/responses/methods/create
