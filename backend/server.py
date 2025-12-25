from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt
from enum import Enum
import csv
import io
from fastapi.responses import StreamingResponse

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET', 'hso-management-secret-key-2024')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

# Create the main app
app = FastAPI(title="HSO Management System")
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# Logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# Enums
class UserRole(str, Enum):
    HSO = "hso"
    POD = "pod"
    SUPERVISOR = "supervisor"
    MANAGER = "manager"

class BookingStatus(str, Enum):
    BOOKED = "booked"
    SAMPLE_COLLECTED = "sample_collected"
    REPORT_READY = "report_ready"

class BookingType(str, Enum):
    BLOOD_TEST = "blood_test"
    HEALTH_CHECKUP = "health_checkup"

# Point Configuration
POINT_CONFIG = {
    "survey_submitted": 5,
    "booking_created": 3,
    "sample_collected": 5,
    "report_ready": 7,
}

MONTHLY_TARGETS = {
    "hso": 20,
    "pod": 80,
    "supervisor": 400,
}

# Models
class UserCreate(BaseModel):
    username: str
    password: str
    name: str
    mobile: str
    role: UserRole
    supervisor_id: Optional[str] = None
    pod_id: Optional[str] = None

class UserLogin(BaseModel):
    username: str
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    username: str
    name: str
    mobile: str
    role: UserRole
    supervisor_id: Optional[str] = None
    pod_id: Optional[str] = None
    created_at: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class HealthSurveyCreate(BaseModel):
    name: str
    phone: str
    age: int
    blood_pressure: Optional[str] = None
    heart_rate: Optional[int] = None
    weight: Optional[float] = None
    height: Optional[float] = None
    notes: Optional[str] = None

class HealthSurveyResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    phone: str
    age: int
    blood_pressure: Optional[str] = None
    heart_rate: Optional[int] = None
    weight: Optional[float] = None
    height: Optional[float] = None
    notes: Optional[str] = None
    created_by: str
    created_by_name: str
    created_at: str

class BookingCreate(BaseModel):
    booking_type: BookingType
    customer_name: str
    phone: str
    booking_date: str

class BookingUpdate(BaseModel):
    status: BookingStatus

class BookingResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    booking_type: BookingType
    customer_name: str
    phone: str
    booking_date: str
    status: BookingStatus
    created_by: str
    created_by_name: str
    created_at: str
    updated_at: Optional[str] = None

class AttendanceResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    user_id: str
    user_name: str
    date: str
    check_in_time: str
    activity_type: str

class PointRecord(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    user_id: str
    user_name: str
    activity_type: str
    points: int
    date: str
    created_at: str

class UserAssignment(BaseModel):
    user_id: str
    target_id: str  # pod_id for HSO, supervisor_id for POD

# Helper Functions
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())

def create_token(user_id: str, role: str) -> str:
    payload = {
        "user_id": user_id,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("user_id")
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def mark_attendance(user_id: str, user_name: str, activity_type: str):
    """Auto-mark attendance on first activity of the day"""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    existing = await db.attendance.find_one({"user_id": user_id, "date": today})
    
    if not existing:
        attendance = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "user_name": user_name,
            "date": today,
            "check_in_time": datetime.now(timezone.utc).isoformat(),
            "activity_type": activity_type
        }
        await db.attendance.insert_one(attendance)

async def add_points(user_id: str, user_name: str, activity_type: str):
    """Add points for an activity"""
    points = POINT_CONFIG.get(activity_type, 0)
    if points > 0:
        record = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "user_name": user_name,
            "activity_type": activity_type,
            "points": points,
            "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.points.insert_one(record)

# Auth Routes
@api_router.post("/auth/register", response_model=UserResponse)
async def register(user_data: UserCreate):
    existing = await db.users.find_one({"username": user_data.username})
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")
    
    user = {
        "id": str(uuid.uuid4()),
        "username": user_data.username,
        "password": hash_password(user_data.password),
        "name": user_data.name,
        "mobile": user_data.mobile,
        "role": user_data.role.value,
        "supervisor_id": user_data.supervisor_id,
        "pod_id": user_data.pod_id,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user)
    
    return UserResponse(
        id=user["id"],
        username=user["username"],
        name=user["name"],
        mobile=user["mobile"],
        role=user["role"],
        supervisor_id=user["supervisor_id"],
        pod_id=user["pod_id"],
        created_at=user["created_at"]
    )

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"username": credentials.username}, {"_id": 0})
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_token(user["id"], user["role"])
    
    return TokenResponse(
        access_token=token,
        user=UserResponse(
            id=user["id"],
            username=user["username"],
            name=user["name"],
            mobile=user["mobile"],
            role=user["role"],
            supervisor_id=user.get("supervisor_id"),
            pod_id=user.get("pod_id"),
            created_at=user["created_at"]
        )
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(
        id=current_user["id"],
        username=current_user["username"],
        name=current_user["name"],
        mobile=current_user["mobile"],
        role=current_user["role"],
        supervisor_id=current_user.get("supervisor_id"),
        pod_id=current_user.get("pod_id"),
        created_at=current_user["created_at"]
    )

# Health Survey Routes
@api_router.post("/surveys", response_model=HealthSurveyResponse, status_code=201)
async def create_survey(survey: HealthSurveyCreate, current_user: dict = Depends(get_current_user)):
    survey_doc = {
        "id": str(uuid.uuid4()),
        **survey.model_dump(),
        "created_by": current_user["id"],
        "created_by_name": current_user["name"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.surveys.insert_one(survey_doc)
    
    # Mark attendance and add points
    await mark_attendance(current_user["id"], current_user["name"], "survey")
    await add_points(current_user["id"], current_user["name"], "survey_submitted")
    
    return HealthSurveyResponse(**{k: v for k, v in survey_doc.items() if k != "_id"})

@api_router.get("/surveys", response_model=List[HealthSurveyResponse])
async def get_surveys(current_user: dict = Depends(get_current_user)):
    query = {}
    if current_user["role"] == UserRole.HSO.value:
        query["created_by"] = current_user["id"]
    elif current_user["role"] == UserRole.POD.value:
        # Get HSOs under this POD
        hso_ids = [u["id"] async for u in db.users.find({"pod_id": current_user["id"]}, {"id": 1})]
        hso_ids.append(current_user["id"])
        query["created_by"] = {"$in": hso_ids}
    elif current_user["role"] == UserRole.SUPERVISOR.value:
        # Get all PODs under supervisor, then their HSOs
        pod_ids = [u["id"] async for u in db.users.find({"supervisor_id": current_user["id"]}, {"id": 1})]
        hso_ids = [u["id"] async for u in db.users.find({"pod_id": {"$in": pod_ids}}, {"id": 1})]
        all_ids = pod_ids + hso_ids + [current_user["id"]]
        query["created_by"] = {"$in": all_ids}
    
    surveys = await db.surveys.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [HealthSurveyResponse(**s) for s in surveys]

# Booking Routes
@api_router.post("/bookings", response_model=BookingResponse, status_code=201)
async def create_booking(booking: BookingCreate, current_user: dict = Depends(get_current_user)):
    booking_doc = {
        "id": str(uuid.uuid4()),
        **booking.model_dump(),
        "status": BookingStatus.BOOKED.value,
        "created_by": current_user["id"],
        "created_by_name": current_user["name"],
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": None
    }
    await db.bookings.insert_one(booking_doc)
    
    # Mark attendance and add points
    await mark_attendance(current_user["id"], current_user["name"], "booking")
    await add_points(current_user["id"], current_user["name"], "booking_created")
    
    return BookingResponse(**{k: v for k, v in booking_doc.items() if k != "_id"})

@api_router.get("/bookings", response_model=List[BookingResponse])
async def get_bookings(current_user: dict = Depends(get_current_user)):
    query = {}
    if current_user["role"] == UserRole.HSO.value:
        query["created_by"] = current_user["id"]
    elif current_user["role"] == UserRole.POD.value:
        hso_ids = [u["id"] async for u in db.users.find({"pod_id": current_user["id"]}, {"id": 1})]
        hso_ids.append(current_user["id"])
        query["created_by"] = {"$in": hso_ids}
    elif current_user["role"] == UserRole.SUPERVISOR.value:
        pod_ids = [u["id"] async for u in db.users.find({"supervisor_id": current_user["id"]}, {"id": 1})]
        hso_ids = [u["id"] async for u in db.users.find({"pod_id": {"$in": pod_ids}}, {"id": 1})]
        all_ids = pod_ids + hso_ids + [current_user["id"]]
        query["created_by"] = {"$in": all_ids}
    
    bookings = await db.bookings.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [BookingResponse(**b) for b in bookings]

@api_router.patch("/bookings/{booking_id}", response_model=BookingResponse)
async def update_booking_status(booking_id: str, update: BookingUpdate, current_user: dict = Depends(get_current_user)):
    booking = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    
    # Add points for status change
    if update.status == BookingStatus.SAMPLE_COLLECTED:
        await add_points(current_user["id"], current_user["name"], "sample_collected")
    elif update.status == BookingStatus.REPORT_READY:
        await add_points(current_user["id"], current_user["name"], "report_ready")
    
    await db.bookings.update_one(
        {"id": booking_id},
        {"$set": {"status": update.status.value, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    updated = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
    return BookingResponse(**updated)

# Attendance Routes
@api_router.get("/attendance", response_model=List[AttendanceResponse])
async def get_attendance(
    date: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if date:
        query["date"] = date
    
    if current_user["role"] == UserRole.HSO.value:
        query["user_id"] = current_user["id"]
    elif current_user["role"] == UserRole.POD.value:
        hso_ids = [u["id"] async for u in db.users.find({"pod_id": current_user["id"]}, {"id": 1})]
        hso_ids.append(current_user["id"])
        query["user_id"] = {"$in": hso_ids}
    elif current_user["role"] == UserRole.SUPERVISOR.value:
        pod_ids = [u["id"] async for u in db.users.find({"supervisor_id": current_user["id"]}, {"id": 1})]
        hso_ids = [u["id"] async for u in db.users.find({"pod_id": {"$in": pod_ids}}, {"id": 1})]
        all_ids = pod_ids + hso_ids + [current_user["id"]]
        query["user_id"] = {"$in": all_ids}
    
    attendance = await db.attendance.find(query, {"_id": 0}).sort("check_in_time", -1).to_list(1000)
    return [AttendanceResponse(**a) for a in attendance]

# Points Routes (Hidden from HSO)
@api_router.get("/points/summary")
async def get_points_summary(
    date: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    # HSO cannot see points
    if current_user["role"] == UserRole.HSO.value:
        raise HTTPException(status_code=403, detail="Access denied")
    
    query = {}
    if date:
        query["date"] = date
    else:
        # Default to current month
        today = datetime.now(timezone.utc)
        start_of_month = today.replace(day=1).strftime("%Y-%m-%d")
        query["date"] = {"$gte": start_of_month}
    
    # Build user filter based on role
    user_ids = []
    if current_user["role"] == UserRole.POD.value:
        user_ids = [u["id"] async for u in db.users.find({"pod_id": current_user["id"]}, {"id": 1})]
        user_ids.append(current_user["id"])
    elif current_user["role"] == UserRole.SUPERVISOR.value:
        pod_ids = [u["id"] async for u in db.users.find({"supervisor_id": current_user["id"]}, {"id": 1})]
        hso_ids = [u["id"] async for u in db.users.find({"pod_id": {"$in": pod_ids}}, {"id": 1})]
        user_ids = pod_ids + hso_ids + [current_user["id"]]
    
    if user_ids:
        query["user_id"] = {"$in": user_ids}
    
    # Aggregate points by user
    pipeline = [
        {"$match": query},
        {"$group": {
            "_id": {"user_id": "$user_id", "user_name": "$user_name"},
            "total_points": {"$sum": "$points"},
            "survey_points": {"$sum": {"$cond": [{"$eq": ["$activity_type", "survey_submitted"]}, "$points", 0]}},
            "booking_points": {"$sum": {"$cond": [{"$eq": ["$activity_type", "booking_created"]}, "$points", 0]}},
            "sample_points": {"$sum": {"$cond": [{"$eq": ["$activity_type", "sample_collected"]}, "$points", 0]}},
            "report_points": {"$sum": {"$cond": [{"$eq": ["$activity_type", "report_ready"]}, "$points", 0]}},
        }},
        {"$sort": {"total_points": -1}}
    ]
    
    results = await db.points.aggregate(pipeline).to_list(100)
    
    summary = []
    for r in results:
        user = await db.users.find_one({"id": r["_id"]["user_id"]}, {"_id": 0, "role": 1})
        target = MONTHLY_TARGETS.get(user["role"] if user else "hso", 20)
        summary.append({
            "user_id": r["_id"]["user_id"],
            "user_name": r["_id"]["user_name"],
            "total_points": r["total_points"],
            "target": target,
            "achievement_percentage": round((r["total_points"] / target) * 100, 1) if target > 0 else 0,
            "survey_points": r["survey_points"],
            "booking_points": r["booking_points"],
            "sample_points": r["sample_points"],
            "report_points": r["report_points"]
        })
    
    return summary

# User Management Routes
@api_router.get("/users", response_model=List[UserResponse])
async def get_users(role: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in [UserRole.SUPERVISOR.value, UserRole.MANAGER.value]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    query = {}
    if role:
        query["role"] = role
    
    if current_user["role"] == UserRole.SUPERVISOR.value:
        # Supervisor can only see their PODs and PODs' HSOs
        pod_ids = [u["id"] async for u in db.users.find({"supervisor_id": current_user["id"]}, {"id": 1})]
        query["$or"] = [
            {"supervisor_id": current_user["id"]},
            {"pod_id": {"$in": pod_ids}}
        ]
    
    users = await db.users.find(query, {"_id": 0, "password": 0}).to_list(1000)
    return [UserResponse(**u) for u in users]

@api_router.post("/users/assign")
async def assign_user(assignment: UserAssignment, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in [UserRole.SUPERVISOR.value, UserRole.MANAGER.value]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    user = await db.users.find_one({"id": assignment.user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    update = {}
    if user["role"] == UserRole.HSO.value:
        update["pod_id"] = assignment.target_id
    elif user["role"] == UserRole.POD.value:
        update["supervisor_id"] = assignment.target_id
    
    await db.users.update_one({"id": assignment.user_id}, {"$set": update})
    return {"message": "User assigned successfully"}

# Dashboard Stats
@api_router.get("/dashboard/stats")
async def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    start_of_month = datetime.now(timezone.utc).replace(day=1).strftime("%Y-%m-%d")
    
    user_query = {}
    if current_user["role"] == UserRole.HSO.value:
        user_query["created_by"] = current_user["id"]
    elif current_user["role"] == UserRole.POD.value:
        hso_ids = [u["id"] async for u in db.users.find({"pod_id": current_user["id"]}, {"id": 1})]
        hso_ids.append(current_user["id"])
        user_query["created_by"] = {"$in": hso_ids}
    elif current_user["role"] == UserRole.SUPERVISOR.value:
        pod_ids = [u["id"] async for u in db.users.find({"supervisor_id": current_user["id"]}, {"id": 1})]
        hso_ids = [u["id"] async for u in db.users.find({"pod_id": {"$in": pod_ids}}, {"id": 1})]
        all_ids = pod_ids + hso_ids + [current_user["id"]]
        user_query["created_by"] = {"$in": all_ids}
    
    # Today's stats
    today_surveys = await db.surveys.count_documents({**user_query, "created_at": {"$regex": f"^{today}"}})
    today_bookings = await db.bookings.count_documents({**user_query, "created_at": {"$regex": f"^{today}"}})
    
    # Monthly stats
    monthly_surveys = await db.surveys.count_documents({**user_query, "created_at": {"$gte": start_of_month}})
    monthly_bookings = await db.bookings.count_documents({**user_query, "created_at": {"$gte": start_of_month}})
    
    # Booking status counts
    booked = await db.bookings.count_documents({**user_query, "status": BookingStatus.BOOKED.value})
    sample_collected = await db.bookings.count_documents({**user_query, "status": BookingStatus.SAMPLE_COLLECTED.value})
    report_ready = await db.bookings.count_documents({**user_query, "status": BookingStatus.REPORT_READY.value})
    
    stats = {
        "today": {
            "surveys": today_surveys,
            "bookings": today_bookings,
            "total_activities": today_surveys + today_bookings
        },
        "monthly": {
            "surveys": monthly_surveys,
            "bookings": monthly_bookings,
            "total_activities": monthly_surveys + monthly_bookings
        },
        "booking_status": {
            "booked": booked,
            "sample_collected": sample_collected,
            "report_ready": report_ready
        }
    }
    
    # Add team stats for POD/Supervisor/Manager
    if current_user["role"] in [UserRole.POD.value, UserRole.SUPERVISOR.value, UserRole.MANAGER.value]:
        if current_user["role"] == UserRole.POD.value:
            team_count = await db.users.count_documents({"pod_id": current_user["id"]})
        elif current_user["role"] == UserRole.SUPERVISOR.value:
            pod_count = await db.users.count_documents({"supervisor_id": current_user["id"]})
            pod_ids = [u["id"] async for u in db.users.find({"supervisor_id": current_user["id"]}, {"id": 1})]
            hso_count = await db.users.count_documents({"pod_id": {"$in": pod_ids}})
            stats["team"] = {"pods": pod_count, "hsos": hso_count}
        else:
            stats["team"] = {
                "supervisors": await db.users.count_documents({"role": UserRole.SUPERVISOR.value}),
                "pods": await db.users.count_documents({"role": UserRole.POD.value}),
                "hsos": await db.users.count_documents({"role": UserRole.HSO.value})
            }
        
        if current_user["role"] == UserRole.POD.value:
            stats["team"] = {"hsos": team_count}
    
    return stats

# Reports Export
@api_router.get("/reports/export")
async def export_reports(
    report_type: str = "surveys",
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    if current_user["role"] not in [UserRole.SUPERVISOR.value, UserRole.MANAGER.value]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    query = {}
    if start_date:
        query["created_at"] = {"$gte": start_date}
    if end_date:
        if "created_at" in query:
            query["created_at"]["$lte"] = end_date + "T23:59:59"
        else:
            query["created_at"] = {"$lte": end_date + "T23:59:59"}
    
    if current_user["role"] == UserRole.SUPERVISOR.value:
        pod_ids = [u["id"] async for u in db.users.find({"supervisor_id": current_user["id"]}, {"id": 1})]
        hso_ids = [u["id"] async for u in db.users.find({"pod_id": {"$in": pod_ids}}, {"id": 1})]
        all_ids = pod_ids + hso_ids + [current_user["id"]]
        query["created_by"] = {"$in": all_ids}
    
    output = io.StringIO()
    writer = csv.writer(output)
    
    if report_type == "surveys":
        writer.writerow(["ID", "Name", "Phone", "Age", "Blood Pressure", "Heart Rate", "Weight", "Height", "Notes", "Created By", "Created At"])
        surveys = await db.surveys.find(query, {"_id": 0}).to_list(10000)
        for s in surveys:
            writer.writerow([
                s["id"], s["name"], s["phone"], s["age"],
                s.get("blood_pressure", ""), s.get("heart_rate", ""),
                s.get("weight", ""), s.get("height", ""),
                s.get("notes", ""), s["created_by_name"], s["created_at"]
            ])
    elif report_type == "bookings":
        writer.writerow(["ID", "Type", "Customer", "Phone", "Booking Date", "Status", "Created By", "Created At"])
        bookings = await db.bookings.find(query, {"_id": 0}).to_list(10000)
        for b in bookings:
            writer.writerow([
                b["id"], b["booking_type"], b["customer_name"], b["phone"],
                b["booking_date"], b["status"], b["created_by_name"], b["created_at"]
            ])
    elif report_type == "points":
        writer.writerow(["User ID", "User Name", "Activity Type", "Points", "Date", "Created At"])
        points = await db.points.find(query, {"_id": 0}).to_list(10000)
        for p in points:
            writer.writerow([
                p["user_id"], p["user_name"], p["activity_type"],
                p["points"], p["date"], p["created_at"]
            ])
    
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={report_type}_report.csv"}
    )

# Seed data endpoint (for testing)
@api_router.post("/seed")
async def seed_data():
    # Check if already seeded
    existing = await db.users.find_one({"username": "manager1"})
    if existing:
        return {"message": "Data already seeded"}
    
    # Create Manager
    manager = {
        "id": str(uuid.uuid4()),
        "username": "manager1",
        "password": hash_password("manager123"),
        "name": "Rajesh Kumar",
        "mobile": "9876543210",
        "role": UserRole.MANAGER.value,
        "supervisor_id": None,
        "pod_id": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(manager)
    
    # Create Supervisor
    supervisor = {
        "id": str(uuid.uuid4()),
        "username": "supervisor1",
        "password": hash_password("super123"),
        "name": "Priya Sharma",
        "mobile": "9876543211",
        "role": UserRole.SUPERVISOR.value,
        "supervisor_id": None,
        "pod_id": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(supervisor)
    
    # Create POD
    pod = {
        "id": str(uuid.uuid4()),
        "username": "pod1",
        "password": hash_password("pod123"),
        "name": "Amit Patel",
        "mobile": "9876543212",
        "role": UserRole.POD.value,
        "supervisor_id": supervisor["id"],
        "pod_id": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(pod)
    
    # Create HSO
    hso = {
        "id": str(uuid.uuid4()),
        "username": "hso1",
        "password": hash_password("hso123"),
        "name": "Sunita Devi",
        "mobile": "9876543213",
        "role": UserRole.HSO.value,
        "supervisor_id": None,
        "pod_id": pod["id"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(hso)
    
    return {
        "message": "Seed data created",
        "users": {
            "manager": {"username": "manager1", "password": "manager123"},
            "supervisor": {"username": "supervisor1", "password": "super123"},
            "pod": {"username": "pod1", "password": "pod123"},
            "hso": {"username": "hso1", "password": "hso123"}
        }
    }

@api_router.get("/")
async def root():
    return {"message": "HSO Management System API"}

# Include the router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
