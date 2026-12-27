# Single-container DocuMind AI: React static UI served by Spring Boot.
# Deployment scaffolding - not built/verified locally (no Docker daemon available).

FROM node:20-alpine AS frontend
WORKDIR /ui
COPY frontend/package.json frontend/package-lock.json* ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM maven:3.9-eclipse-temurin-21 AS backend
WORKDIR /app
COPY backend/documind-ai/pom.xml ./pom.xml
RUN mvn -B dependency:go-offline
COPY backend/documind-ai/src ./src
COPY --from=frontend /ui/dist ./src/main/resources/static
RUN mvn -B -DskipTests package

FROM eclipse-temurin:21-jre
RUN useradd --system --uid 10001 documind && \
    mkdir -p /opt/render/project/data && \
    chown -R documind:documind /opt/render/project
WORKDIR /app
COPY --from=backend /app/target/documind-ai-1.0.0.jar ./app.jar
RUN chown documind:documind ./app.jar
USER documind
ENV PORT=8080
ENV UPLOAD_DIR=/opt/render/project/data/uploads
ENV DATABASE_URL=jdbc:h2:file:/opt/render/project/data/documind;AUTO_SERVER=TRUE
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
