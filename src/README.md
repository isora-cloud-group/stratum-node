# Directorio de Código Fuente de la Aplicación (src/)

Este directorio está destinado para alojar el código fuente de tu aplicación Node.js (Express, Fastify, NestJS, Next.js, etc.).

### Modos de Uso:
1. **Clonación Directa / CI/CD:**  
   Tu tubería de despliegue o comando de clonación debe descargar el repositorio de tu aplicación dentro de esta carpeta `src/`.
2. **Volumen Local (Desarrollo):**  
   Puedes montar tu código local directamente vinculando este directorio en `docker-compose.yml`:
   ```yaml
   volumes:
     - ./src:/app/src
   ```
3. **Punto de Entrada:**  
   El contenedor detectará automáticamente tu archivo `package.json` y ejecutará el script `npm start` (o `src/index.js` / `src/server.js`).
