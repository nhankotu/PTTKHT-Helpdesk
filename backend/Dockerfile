FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /build
COPY pom.xml .
COPY src ./src
RUN mvn -B -Dmaven.test.skip=true package

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /build/target/helpdesk-backend-*.jar /app/helpdesk.jar
ENTRYPOINT ["java", "-jar", "/app/helpdesk.jar"]
