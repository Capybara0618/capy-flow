FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
COPY src ./src
RUN mvn -B -ntp package

FROM eclipse-temurin:21-jre-jammy
WORKDIR /app
COPY --from=build /src/target/studio-*.jar ./studio.jar
USER 10001:10001
ENTRYPOINT ["java","-Xmx448m","-Djava.awt.headless=true","-jar","studio.jar"]
