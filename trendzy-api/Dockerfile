FROM maven:3.9.6-eclipse-temurin-17 AS builder
WORKDIR /app
# Maven Central rate limits (429) shared build machines: read it through Google's mirror (maven-settings.xml).
COPY maven-settings.xml /root/.m2/settings.xml
COPY pom.xml .
COPY src ./src
RUN mvn -B clean package -DskipTests

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=builder /app/target/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
