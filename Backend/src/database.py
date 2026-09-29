from datetime import datetime
from sqlalchemy import Column, Integer, String, DateTime, Boolean
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import declarative_base

# SQLite locally for lightweight execution; swapping URL connects to PostgreSQL
DATABASE_URL = "sqlite+aiosqlite:///./trafficops.db"

engine = create_async_engine(DATABASE_URL, echo=False)
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
Base = declarative_base()

class IncidentLog(Base):
    __tablename__ = "incident_logs"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, default=datetime.utcnow)
    junction_name = Column(String, default="Junction Alpha")
    ambulance_detected = Column(Boolean, default=False)
    signal_status = Column(String, default="RED")

async def init_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

async def log_incident(detected: bool, signal: str, junction: str = "Junction Alpha"):
    async with AsyncSessionLocal() as session:
        log_entry = IncidentLog(
            ambulance_detected=detected,
            signal_status=signal,
            junction_name=junction
        )
        session.add(log_entry)
        await session.commit()