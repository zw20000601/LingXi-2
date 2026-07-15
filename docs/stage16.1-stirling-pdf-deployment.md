# Stage 16.1: Stirling-PDF Deployment

## Scope

Stirling-PDF is an internal, server-side PDF post-processing service for LingXi. The browser never calls it directly. This integration uses the `/api/v1` endpoints for compression, rotation, and text watermarking.

## BaoTa Docker deployment

Bind the container to loopback only. Do not expose port 3002 through BaoTa, Nginx, or a public security-group rule.

```bash
docker run -d \
  --name lingxi-stirling-pdf \
  --restart unless-stopped \
  -p 127.0.0.1:3002:8080 \
  -v /www/wwwroot/lingxi/stirling-data:/configs \
  -e SECURITY_ENABLELOGIN=false \
  stirlingtools/stirling-pdf:latest
```

Set `SECURITY_CUSTOMGLOBALAPIKEY` in the container and put the same value in LingXi's server-only `STIRLING_PDF_API_KEY`. LingXi refuses Stirling requests when this key is missing. Never expose either value to the browser.

## LingXi environment

```env
STIRLING_PDF_URL="http://127.0.0.1:3002"
STIRLING_PDF_TIMEOUT_MS="60000"
STIRLING_PDF_API_KEY="server-only-stirling-api-key"
```

`STIRLING_PDF_URL` and `STIRLING_PDF_API_KEY` must not use a `NEXT_PUBLIC_` prefix.

## Verify before enabling user traffic

```bash
curl -I http://127.0.0.1:3002/swagger-ui.html
docker logs --tail 100 lingxi-stirling-pdf
npm run build
pm2 restart lingxi --update-env
```

Then, while signed in as a normal user, manually verify PDF compression, 90 degree rotation with a page range, and a short text watermark. Confirm each result uses `/api/tool-tasks/:id/download`, no error includes the internal service address, and the task plus audit records are present.

## Compatibility note

The request format follows Stirling's built-in Swagger documentation: the API accepts `fileInput` multipart files, and text watermarking is under `/api/v1/security/add-watermark`. Pin and validate the exact Docker image in production before automatic image upgrades.
