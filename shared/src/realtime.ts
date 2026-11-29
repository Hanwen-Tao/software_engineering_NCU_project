/**
 * Socket.IO 事件型別，伺服器與各種畫面共用（research R-05）。
 *
 * 001 只建立連線，還沒有任何事件；002 起在這兩個介面加入活動、搶答等事件。
 */

/** 伺服器送給畫面的事件。 */
export interface ServerToClientEvents {}

/** 畫面送給伺服器的事件。 */
export interface ClientToServerEvents {}
