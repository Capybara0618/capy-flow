import java.sql.DriverManager;
import java.sql.Connection;

class InitDatabase {
    static boolean exists(Connection conn, String query) throws Exception {
        try (var stmt = conn.createStatement(); var rows = stmt.executeQuery(query)) {
            return rows.next();
        }
    }

    public static void main(String[] args) throws Exception {
        var password = System.getenv("CAPY_APP_PASSWORD");
        if (password == null || !password.matches("[a-zA-Z0-9_-]{30,80}")) throw new IllegalArgumentException();
        try (var conn = DriverManager.getConnection(args[0], "capy_cluster", System.getenv("CAPY_CLUSTER_PASSWORD"));
             var sql = conn.createStatement()) {
            if (!exists(conn, "SELECT 1 FROM pg_roles WHERE rolname='capy'"))
                sql.execute("CREATE ROLE capy LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '" + password + "'");
            if (!exists(conn, "SELECT 1 FROM pg_database WHERE datname='capy_studio'"))
                sql.execute("CREATE DATABASE capy_studio OWNER capy ENCODING 'UTF8'");
        }
    }
}
