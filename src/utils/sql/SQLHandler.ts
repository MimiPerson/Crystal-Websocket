import { DatabaseSync } from "node:sqlite";


const DB = new DatabaseSync("./data/userList.db");

console.log(DB.isOpen)
DB.exec("CREATE TABLE IF NOT EXISTS userList (UID INTEGER PRIMARY KEY, user TEXT, broadcasterType TEXT, creationDate TEXT, description TEXT, firstStreak INTEGER, firstHighScore INTEGER, firstVip INTEGER, isFollowed INTEGER, isModerator INTEGER, pieces INTEGER)");
const userList = DB.prepare("SELECT * FROM userList");


type UserData = {
    UID: string;
    user: string;
    broadcasterType: string;
    creationDate: Date;
    description: string;
    firstStreak: number;
    firstHighScore: number;
    firstVip: boolean;
    isFollowed: boolean;
    isModerator: boolean;
    pieces: number;
}
type QueryType = "UID" | "user" | "broadcasterType" | "creationDate" | "description" | "firstStreak" | "firstHighScore" | "firstVip" | "isFollowed" | "isModerator" | "pieces";

export class User {
    public db: DatabaseSync;
    public UID: string = "";
    public user: string = "";
    public broadcasterType: string = "";
    public creationDate: Date = new Date();
    public description: string = "";
    public firstStreak: number = 0;
    public firstHighScore: number = 0;
    public firstVip: boolean = false;
    public isFollowed: boolean = false;
    public isModerator: boolean = false;
    public pieces: number = 0;

    constructor(UserData: Partial<UserData>) {
        this.db = new DatabaseSync("./data/userList.db");
        this.UID = UserData.UID || "";
        this.user = UserData.user || "";
        this.broadcasterType = UserData.broadcasterType || "";
        this.creationDate = UserData.creationDate || new Date();
        this.description = UserData.description || "";
        this.firstStreak = UserData.firstStreak || 0;
        this.firstHighScore = UserData.firstHighScore || 0;
        this.firstVip = UserData.firstVip || false;
        this.isFollowed = UserData.isFollowed || false;
        this.isModerator = UserData.isModerator || false;
        this.pieces = UserData.pieces || 0;
    }
    public async get(query: QueryType, value: string): Promise<User[] | null> {
        const user = this.db.prepare(`SELECT * FROM userList WHERE ${query} = "${value}"`).all();

        if (user.length < 0) return null;

        return user.map((user) => new User(user));
    }

    public async save() {
        this.db.exec(`INSERT OR REPLACE INTO userList (UID, user, broadcasterType, creationDate, description, firstStreak, firstHighScore, firstVip, isFollowed, isModerator, pieces) VALUES (${this.UID}, ${this.user}, ${this.broadcasterType}, ${this.creationDate}, ${this.description}, ${this.firstStreak}, ${this.firstHighScore}, ${this.firstVip}, ${this.isFollowed}, ${this.isModerator}, ${this.pieces})`)
    }

    static async get(query: QueryType, value: string): Promise<User[] | null> {
        const db = new DatabaseSync("./data/userList.db");
        const user = db.prepare(`SELECT * FROM userList WHERE ${query} = ?`).all(value);

        if (user.length < 0) return null;

        return user.map((user) => new User(user));
    }
}


const user = User.get("user", "Ellie_is_Lost");
user.then((user) => {
    console.log(user?.[0].description);
});