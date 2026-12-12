FROM eclipse-temurin:21-jre-alpine
RUN addgroup -S app && adduser -S -G app -u 10001 app
WORKDIR /app
COPY --chown=app:app target/notification-service-*.jar app.jar
USER 10001:10001
EXPOSE 8091 9000
HEALTHCHECK --interval=15s --timeout=4s --start-period=45s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:9000/actuator/health/readiness || exit 1
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-XX:+ExitOnOutOfMemoryError", "-Djava.security.egd=file:/dev/./urandom", "-jar", "/app/app.jar"]
