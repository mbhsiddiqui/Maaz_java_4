# Getting Started

Clone the [repository](https://github.com/mbhsiddiqui/Maaz_java_4) with `git clone https://github.com/mbhsiddiqui/Maaz_java_4.git` and enter `Maaz_java_4`. Use two terminals at the root of the repository. Install JDK 21, Node.js 24 and npm 11. Set `JAVA_HOME` to the JDK and check that `java -version` also reports 21. The first build downloads dependencies.

1. In terminal one, enter `backend`. Run `./mvnw -B clean verify` (PowerShell `.\mvnw.cmd -B clean verify`), then `java -jar target/aether-backend-0.1.0.jar`.
2. Check [health](http://127.0.0.1:8080/api/v1/health). The server should report `UP`.
3. In terminal two, enter `frontend`. Run `npm ci`, `npm run build` and `npm start` in order.
4. Open [the menu](http://127.0.0.1:3000) and choose **New Game**. Keep both processes running until you finish.

No credentials or services are required. Use the root README for alternate ports. A restart clears in-memory sessions.

[Wiki home](Home.md)
