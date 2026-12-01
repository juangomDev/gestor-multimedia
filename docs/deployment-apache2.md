# Guía de Despliegue Unificado con Apache2 (`/boveda`, `/ruralidad` y `/api/v1`)

Esta guía documenta cómo servir **`gestor-multimedia`** bajo `/boveda`, **`ruralidad/web-analista`** bajo `/ruralidad` y **`monolith-backend` v2** bajo `/api/v1` desde un mismo host Apache2 (`http://divulgacion.ine.gob.ve`).

## 1. Módulos Apache2 requeridos

```bash
sudo a2enmod proxy proxy_http headers rewrite expires
sudo systemctl reload apache2
```

## 2. VirtualHost HTTP (`/etc/apache2/sites-available/divulgacion.conf`)

### Opción A — Apache2 sirve `dist/` estático para `/boveda` y hace proxy al backend en `/api/v1`

```apache
<VirtualHost *:80>
    ServerName divulgacion.ine.gob.ve

    # Permitir subidas multipart hasta 55 MB + overhead
    LimitRequestBody 62914560
    ProxyTimeout 120
    ProxyPreserveHost On

    # 1. Backend monolith-backend v2 montado en /api/v1 -> http://127.0.0.1:8080/
    # Stream SSE sin buffering (vital para notificaciones en tiempo real)
    <Location "/api/v1/api/v1/notifications/stream">
        ProxyPass http://127.0.0.1:8080/api/v1/notifications/stream flushpackets=on keepalive=on timeout=3600
        ProxyPassReverse http://127.0.0.1:8080/api/v1/notifications/stream
        SetEnv no-gzip 1
        SetEnv proxy-nokeepalive 0
    </Location>

    ProxyPass /api/v1/ http://127.0.0.1:8080/ flushpackets=on
    ProxyPassReverse /api/v1/ http://127.0.0.1:8080/
    # Cuando se active HTTPS en el futuro, reescribir la ruta de la cookie HttpOnly:
    # ProxyPassReverseCookiePath / /api/v1/

    # 2. Frontend Bóveda (gestor-multimedia) bajo /boveda
    RedirectMatch 301 ^/boveda$ /boveda/
    Alias /boveda /var/www/gestor-multimedia/dist

    <Directory /var/www/gestor-multimedia/dist>
        Options -Indexes +FollowSymLinks
        AllowOverride None
        Require all granted

        FallbackResource /boveda/index.html
    </Directory>

    <LocationMatch "^/boveda/assets/">
        Header set Cache-Control "public, max-age=31536000, immutable"
    </LocationMatch>

    <Location "= /boveda/index.html">
        Header set Cache-Control "no-cache"
    </Location>
</VirtualHost>
```

### Opción B — Apache2 como Reverse Proxy hacia el contenedor Docker/Nginx de `gestor-multimedia`

```apache
RedirectMatch 301 ^/boveda$ /boveda/
ProxyPass /boveda/ http://127.0.0.1:8082/boveda/
ProxyPassReverse /boveda/ http://127.0.0.1:8082/boveda/
```

## 3. Notas de Seguridad en HTTP vs HTTPS

- En **HTTP** sin TLS, los navegadores descartan cookies `Secure` (`HttpOnly`). `gestor-multimedia` v3 almacena el `accessToken` de 15 minutos exclusivamente en **`sessionStorage`** (cero contraseñas, cero `refreshToken` en almacenamiento JS) y cierra la sesión limpiamente al expirar o ante `401 SESSION_REVOKED`.
- Al activar **HTTPS** en Apache2, la rotación automática por cookie `HttpOnly; Secure; SameSite=Strict` funcionará sin cambios de código habilitando `ProxyPassReverseCookiePath / /api/v1/` y cambiando `VITE_API_BASE_URL` a `https://...`.
