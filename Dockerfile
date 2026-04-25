# Build stage
FROM maven:3.9.0-eclipse-temurin-17 AS builder
WORKDIR /build
COPY backend/pom.xml .
RUN mvn dependency:go-offline
COPY backend/src ./src
RUN mvn clean package -DskipTests

# Runtime stage
FROM eclipse-temurin:17-jdk-alpine
WORKDIR /app

# Critical for Render Free Tier: Limit Java memory to stay under 512MB
ENV JAVA_OPTS="-Xmx350m -Xms256m"
ENV SPRING_PROFILES_ACTIVE=prod

# Copy the JAR from builder
COPY --from=builder /build/target/healthcare-*.jar app.jar

# Expose port (Render provides PORT env var, default to 8080)
EXPOSE 8080

# Health check (alpine has wget)
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:8080/api/actuator/health || exit 1

# Run the application with Render PORT environment variable
ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -Dserver.port=${PORT:-8080} -jar app.jar"]
