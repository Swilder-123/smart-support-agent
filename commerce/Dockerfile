FROM node:22-bookworm-slim AS ui
WORKDIR /ui
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /workspace
COPY pom.xml .
COPY src/ src/
COPY --from=ui /ui/dist frontend/dist
RUN mvn -B -ntp package

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /workspace/target/ecommerce-backend-*.jar app.jar
USER 65534
EXPOSE 8081
ENTRYPOINT ["java", "-jar", "app.jar"]
