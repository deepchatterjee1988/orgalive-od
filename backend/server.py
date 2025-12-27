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

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ.get('JWT_SECRET', 'orgalive-health-secret-key-2024')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

app = FastAPI(title="Orgalive Health API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# Enums
class UserRole(str, Enum):
    HSO = "hso"
    POD = "pod"
    SUPERVISOR = "supervisor"
    MANAGER = "manager"
    SUPER_ADMIN = "super_admin"

class BookingStatus(str, Enum):
    BOOKED = "booked"
    SAMPLE_COLLECTED = "sample_collected"
    REPORT_READY = "report_ready"

class ProductCategory(str, Enum):
    BLOOD_TEST = "blood_test"
    HEALTH_CHECKUP = "health_checkup"
    SCREENING = "screening"
    VACCINATION = "vaccination"
    CONSULTATION = "consultation"

MONTHLY_TARGETS = {
    "hso": 20,
    "pod": 80,
    "supervisor": 400,
    "manager": 0,
    "super_admin": 0,
}

# ============== MODELS ==============
class UserCreate(BaseModel):
    username: str
    password: str
    name: str
    mobile: str
    role: UserRole
    supervisor_id: Optional[str] = None
    pod_id: Optional[str] = None

class UserUpdate(BaseModel):
    name: Optional[str] = None
    mobile: Optional[str] = None
    role: Optional[UserRole] = None
    supervisor_id: Optional[str] = None
    pod_id: Optional[str] = None
    is_active: Optional[bool] = None

class PasswordReset(BaseModel):
    user_id: str
    new_password: str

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
    is_active: bool = True
    created_at: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

# Product/Service Models
class ProductCreate(BaseModel):
    name: str
    price: float
    point_value: int
    category: ProductCategory
    is_active: bool = True

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    price: Optional[float] = None
    point_value: Optional[int] = None
    category: Optional[ProductCategory] = None
    is_active: Optional[bool] = None

class ProductResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    price: float
    point_value: int
    category: ProductCategory
    is_active: bool
    created_at: str

# Health Survey Models
class SurveyPurpose(str, Enum):
    NONE = "none"
    TEST = "test"
    PRODUCT = "product"
    COURSE = "course"

class HealthSurveyCreate(BaseModel):
    # Original patient details
    patient_name: str
    phone: str
    age: int
    camp_date: str
    camp_area: str
    # Vitals (optional)
    blood_pressure: Optional[str] = None
    heart_rate: Optional[int] = None
    weight: Optional[float] = None
    height: Optional[float] = None
    # Notes and follow-up
    notes: Optional[str] = None
    follow_up_required: bool = False
    follow_up_date: Optional[str] = None
    # NEW: Patient Purpose Details (data capture only)
    purpose: SurveyPurpose = SurveyPurpose.NONE
    purpose_name: Optional[str] = None
    purpose_amount: Optional[float] = None
    purpose_point: Optional[float] = None

class HealthSurveyResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    # Original fields
    patient_name: str
    phone: str
    age: int
    camp_date: str
    camp_area: str
    blood_pressure: Optional[str] = None
    heart_rate: Optional[int] = None
    weight: Optional[float] = None
    height: Optional[float] = None
    notes: Optional[str] = None
    follow_up_required: bool = False
    follow_up_date: Optional[str] = None
    # NEW: Patient Purpose Details
    purpose: str = "none"
    purpose_name: Optional[str] = None
    purpose_amount: Optional[float] = None
    purpose_point: Optional[float] = None
    # Metadata
    created_by: str
    created_by_name: str
    created_at: str

# Booking Models
class BookingProductItem(BaseModel):
    product_id: str
    product_name: str
    point_value: int

class BookingCreate(BaseModel):
    customer_name: str
    phone: str
    booking_date: str
    product_ids: List[str]

class BookingResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    customer_name: str
    phone: str
    booking_date: str
    products: List[BookingProductItem]
    total_points: int
    status: BookingStatus
    created_by: str
    created_by_name: str
    created_at: str
    updated_at: Optional[str] = None

class BookingUpdate(BaseModel):
    status: BookingStatus

# Attendance
class AttendanceResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    user_id: str
    user_name: str
    date: str
    check_in_time: str
    activity_type: str

# Point Record
class PointRecord(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    user_id: str
    user_name: str
    activity_type: str
    points: float  # Decimal points
    date: str
    booking_id: Optional[str] = None
    created_at: str

# Point Management Models (Admin Only)
class ManualPointAssign(BaseModel):
    user_id: str
    points: float  # Decimal points allowed
    month: str  # YYYY-MM format
    remark: Optional[str] = None

class PointAdjustment(BaseModel):
    user_id: str
    points: float  # Decimal points allowed (positive = increase, negative = decrease)
    month: str
    remark: Optional[str] = None

class PointHistoryResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    user_id: str
    user_name: str
    points: float
    month: str
    action_type: str  # "assign" or "adjust"
    remark: Optional[str] = None
    created_by: str
    created_by_name: str
    created_at: str

# Monthly Target Models (Admin Only)
class MonthlyTargetSet(BaseModel):
    user_id: str
    month: str  # YYYY-MM format
    target_points: float  # Decimal allowed

class MonthlyTargetResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    user_id: str
    user_name: str
    role: str
    month: str
    target_points: float
    is_auto_calculated: bool = False
    created_by: Optional[str] = None
    created_at: str

# Season Model (replaces Month Close)
class SeasonStartRequest(BaseModel):
    start_date: str  # YYYY-MM-DD format
    name: Optional[str] = None  # Optional season name

class SeasonResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    start_date: str
    end_date: Optional[str] = None
    is_active: bool
    created_by: str
    created_by_name: str
    created_at: str
    total_users: int = 0

# Offers
class OfferCreate(BaseModel):
    title: str
    description: str
    valid_from: str
    valid_till: str

class OfferResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    title: str
    description: str
    valid_from: str
    valid_till: str
    created_by: str
    created_by_name: str
    created_at: str
    is_active: bool = True

# Training Videos
class TrainingVideoCreate(BaseModel):
    title: str
    video_url: str
    description: Optional[str] = None

class TrainingVideoResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    title: str
    video_url: str
    description: Optional[str] = None
    created_by: str
    created_by_name: str
    created_at: str

# Performer
class PerformerCreate(BaseModel):
    user_id: str
    role: str
    month: str
    rank: int = 1
    photo_url: Optional[str] = None
    badge: Optional[str] = None

class PerformerResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    user_id: str
    user_name: str
    role: str
    month: str
    rank: int = 0
    total_points: int = 0
    photo_url: Optional[str] = None
    badge: Optional[str] = None
    created_at: str = ""

class UserAssignment(BaseModel):
    user_id: str
    target_id: str

# Support Message Models
class SupportMessageCreate(BaseModel):
    subject: str
    message: str

class SupportMessageReply(BaseModel):
    message_id: str
    reply: str
    status: str = "REPLIED"  # OPEN, REPLIED, CLOSED

class SupportMessageResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    sender_id: str
    sender_name: str
    sender_role: str
    subject: str
    message: str
    status: str = "OPEN"
    admin_reply: Optional[str] = None
    created_at: str
    replied_at: Optional[str] = None

# ============== SEASON SYSTEM HELPER ==============
async def get_active_season():
    """Get the current active season - SINGLE SOURCE OF TRUTH"""
    season = await db.seasons.find_one({"is_active": True}, {"_id": 0})
    if not season:
        # Initialize first season starting today
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        new_season = {
            "id": str(uuid.uuid4()),
            "name": "Season 1",
            "start_date": today,
            "end_date": None,
            "is_active": True,
            "created_by": "system",
            "created_by_name": "System",
            "created_at": datetime.now(timezone.utc).isoformat(),
            "total_users": 0
        }
        await db.seasons.insert_one(new_season)
        return new_season
    return season

async def get_season_start_date():
    """Get the start date of active season for filtering points"""
    season = await get_active_season()
    return season["start_date"]

# ============== HELPER FUNCTIONS ==============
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
        if not user.get("is_active", True):
            raise HTTPException(status_code=403, detail="Account deactivated")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

def require_roles(*roles):
    async def role_checker(current_user: dict = Depends(get_current_user)):
        if current_user["role"] not in [r.value if isinstance(r, UserRole) else r for r in roles]:
            raise HTTPException(status_code=403, detail="Access denied")
        return current_user
    return role_checker

async def mark_attendance(user_id: str, user_name: str, activity_type: str):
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

async def add_points(user_id: str, user_name: str, activity_type: str, points: int, booking_id: str = None):
    if points > 0:
        record = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "user_name": user_name,
            "activity_type": activity_type,
            "points": points,
            "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            "booking_id": booking_id,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.points.insert_one(record)

async def get_user_points_for_period(user_id: str, start_date: str, end_date: str = None):
    """Get points for a user - filtered by date range"""
    query = {"user_id": user_id, "date": {"$gte": start_date}}
    if end_date:
        query["date"]["$lte"] = end_date
    pipeline = [
        {"$match": query},
        {"$group": {"_id": None, "total": {"$sum": "$points"}}}
    ]
    result = await db.points.aggregate(pipeline).to_list(1)
    return result[0]["total"] if result else 0.0

async def get_user_points_in_season(user_id: str):
    """Get total points for a user in the ACTIVE SEASON"""
    season_start = await get_season_start_date()
    return await get_user_points_for_period(user_id, season_start)

async def get_hso_ids_for_pod(pod_id: str):
    return [u["id"] async for u in db.users.find({"pod_id": pod_id, "role": "hso"}, {"id": 1})]

async def get_pod_ids_for_supervisor(supervisor_id: str):
    return [u["id"] async for u in db.users.find({"supervisor_id": supervisor_id, "role": "pod"}, {"id": 1})]

async def get_all_subordinate_ids(user: dict):
    if user["role"] == UserRole.HSO.value:
        return [user["id"]]
    elif user["role"] == UserRole.POD.value:
        hso_ids = await get_hso_ids_for_pod(user["id"])
        return hso_ids + [user["id"]]
    elif user["role"] == UserRole.SUPERVISOR.value:
        pod_ids = await get_pod_ids_for_supervisor(user["id"])
        hso_ids = []
        for pod_id in pod_ids:
            hso_ids.extend(await get_hso_ids_for_pod(pod_id))
        return pod_ids + hso_ids + [user["id"]]
    else:
        return None  # Manager/Super Admin see all

# ============== AUTH ROUTES ==============
@api_router.post("/auth/register", response_model=UserResponse)
async def register(user_data: UserCreate, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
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
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user)
    return UserResponse(**{k: v for k, v in user.items() if k not in ["_id", "password"]})

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"username": credentials.username}, {"_id": 0})
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Account deactivated")
    
    token = create_token(user["id"], user["role"])
    return TokenResponse(
        access_token=token,
        user=UserResponse(**{k: v for k, v in user.items() if k not in ["_id", "password"]})
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(**{k: v for k, v in current_user.items() if k not in ["_id", "password"]})

# ============== USER MANAGEMENT (SUPER ADMIN ONLY) ==============
@api_router.get("/admin/users", response_model=List[UserResponse])
async def get_all_users(role: Optional[str] = None, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    query = {}
    if role:
        query["role"] = role
    users = await db.users.find(query, {"_id": 0, "password": 0}).to_list(1000)
    return [UserResponse(**u) for u in users]

@api_router.put("/admin/users/{user_id}", response_model=UserResponse)
async def update_user(user_id: str, update: UserUpdate, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    if update_data:
        await db.users.update_one({"id": user_id}, {"$set": update_data})
    
    updated = await db.users.find_one({"id": user_id}, {"_id": 0, "password": 0})
    return UserResponse(**updated)

@api_router.post("/admin/users/reset-password")
async def reset_password(data: PasswordReset, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    user = await db.users.find_one({"id": data.user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    await db.users.update_one(
        {"id": data.user_id},
        {"$set": {"password": hash_password(data.new_password)}}
    )
    return {"message": "Password reset successfully"}

@api_router.delete("/admin/users/{user_id}")
async def deactivate_user(user_id: str, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user["role"] == UserRole.SUPER_ADMIN.value:
        raise HTTPException(status_code=400, detail="Cannot deactivate Super Admin")
    
    await db.users.update_one({"id": user_id}, {"$set": {"is_active": False}})
    return {"message": "User deactivated successfully"}

@api_router.post("/admin/users/{user_id}/activate")
async def activate_user(user_id: str, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    await db.users.update_one({"id": user_id}, {"$set": {"is_active": True}})
    return {"message": "User activated successfully"}

# ============== PRODUCT/SERVICE MASTER (SUPER ADMIN ONLY) ==============
@api_router.post("/admin/products", response_model=ProductResponse, status_code=201)
async def create_product(product: ProductCreate, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    product_doc = {
        "id": str(uuid.uuid4()),
        **product.model_dump(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.products.insert_one(product_doc)
    return ProductResponse(**{k: v for k, v in product_doc.items() if k != "_id"})

@api_router.get("/admin/products", response_model=List[ProductResponse])
async def get_all_products(current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.MANAGER))):
    products = await db.products.find({}, {"_id": 0}).to_list(1000)
    return [ProductResponse(**p) for p in products]

@api_router.put("/admin/products/{product_id}", response_model=ProductResponse)
async def update_product(product_id: str, update: ProductUpdate, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    product = await db.products.find_one({"id": product_id})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    if update_data:
        await db.products.update_one({"id": product_id}, {"$set": update_data})
    
    updated = await db.products.find_one({"id": product_id}, {"_id": 0})
    return ProductResponse(**updated)

@api_router.delete("/admin/products/{product_id}")
async def deactivate_product(product_id: str, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    await db.products.update_one({"id": product_id}, {"$set": {"is_active": False}})
    return {"message": "Product deactivated successfully"}

# Products for booking (HSO/POD - no price visible)
@api_router.get("/products")
async def get_products_for_booking(current_user: dict = Depends(get_current_user)):
    products = await db.products.find({"is_active": True}, {"_id": 0}).to_list(1000)
    # Hide price from HSO, POD, Supervisor
    if current_user["role"] in [UserRole.HSO.value, UserRole.POD.value, UserRole.SUPERVISOR.value]:
        return [{"id": p["id"], "name": p["name"], "category": p["category"], "point_value": p["point_value"]} for p in products]
    return [ProductResponse(**p) for p in products]

# ============== HEALTH SURVEY ==============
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
    await mark_attendance(current_user["id"], current_user["name"], "survey")
    # Survey submission = 0 points (points only via admin)
    return HealthSurveyResponse(**{k: v for k, v in survey_doc.items() if k != "_id"})

@api_router.get("/surveys", response_model=List[HealthSurveyResponse])
async def get_surveys(camp_area: Optional[str] = None, camp_date: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {}
    subordinate_ids = await get_all_subordinate_ids(current_user)
    if subordinate_ids:
        query["created_by"] = {"$in": subordinate_ids}
    if camp_area:
        query["camp_area"] = {"$regex": camp_area, "$options": "i"}
    if camp_date:
        query["camp_date"] = camp_date
    
    surveys = await db.surveys.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    
    # Handle legacy data: map 'name' to 'patient_name' if needed
    result = []
    for s in surveys:
        # Legacy data compatibility: if 'name' exists but 'patient_name' doesn't, use 'name'
        if "patient_name" not in s and "name" in s:
            s["patient_name"] = s.pop("name")
        # Ensure required fields have defaults
        s.setdefault("camp_date", "")
        s.setdefault("camp_area", "")
        s.setdefault("phone", "")
        s.setdefault("age", 0)
        try:
            result.append(HealthSurveyResponse(**s))
        except Exception:
            # Skip records that still fail validation
            continue
    return result

# ============== ADMIN POINT MANAGEMENT ==============
@api_router.post("/admin/points/assign")
async def assign_points(data: ManualPointAssign, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    """Admin manually assigns points to HSO or POD"""
    user = await db.users.find_one({"id": data.user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user["role"] not in [UserRole.HSO.value, UserRole.POD.value]:
        raise HTTPException(status_code=400, detail="Points can only be assigned to HSO or POD")
    
    current_month = datetime.now(timezone.utc).strftime("%Y-%m")
    
    # Add to points collection with TODAY's date (not month start)
    point_record = {
        "id": str(uuid.uuid4()),
        "user_id": data.user_id,
        "user_name": user["name"],
        "activity_type": "admin_assign",
        "points": data.points,
        "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),  # Today's date
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.points.insert_one(point_record)
    
    # Update users.current_points (only for current month assignments)
    if data.month == current_month:
        await db.users.update_one(
            {"id": data.user_id},
            {"$inc": {"current_points": data.points}}
        )
    
    # Save to history for audit
    history_record = {
        "id": str(uuid.uuid4()),
        "user_id": data.user_id,
        "user_name": user["name"],
        "points": data.points,
        "month": data.month,
        "action_type": "assign",
        "remark": data.remark,
        "created_by": current_user["id"],
        "created_by_name": current_user["name"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.point_history.insert_one(history_record)
    
    return {"message": f"Assigned {data.points} points to {user['name']}", "record_id": point_record["id"]}

@api_router.post("/admin/points/adjust")
async def adjust_points(data: PointAdjustment, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    """Admin adjusts (increase/decrease) points for a user"""
    user = await db.users.find_one({"id": data.user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user["role"] not in [UserRole.HSO.value, UserRole.POD.value]:
        raise HTTPException(status_code=400, detail="Points can only be adjusted for HSO or POD")
    
    current_month = datetime.now(timezone.utc).strftime("%Y-%m")
    
    # Add adjustment to points collection with TODAY's date
    point_record = {
        "id": str(uuid.uuid4()),
        "user_id": data.user_id,
        "user_name": user["name"],
        "activity_type": "admin_adjust",
        "points": data.points,
        "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.points.insert_one(point_record)
    
    # Update users.current_points (only for current month adjustments)
    if data.month == current_month:
        await db.users.update_one(
            {"id": data.user_id},
            {"$inc": {"current_points": data.points}}
        )
    
    # Save to history
    history_record = {
        "id": str(uuid.uuid4()),
        "user_id": data.user_id,
        "user_name": user["name"],
        "points": data.points,
        "month": data.month,
        "action_type": "adjust",
        "remark": data.remark,
        "created_by": current_user["id"],
        "created_by_name": current_user["name"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.point_history.insert_one(history_record)
    
    action = "increased" if data.points > 0 else "decreased"
    return {"message": f"Points {action} by {abs(data.points)} for {user['name']}", "record_id": point_record["id"]}

@api_router.get("/admin/points/history")
async def get_point_history(month: Optional[str] = None, user_id: Optional[str] = None, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    """Get point assignment/adjustment history"""
    query = {}
    if month:
        query["month"] = month
    if user_id:
        query["user_id"] = user_id
    
    history = await db.point_history.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    return history

@api_router.get("/admin/points/users")
async def get_assignable_users(current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    """Get list of HSO and POD users for point assignment"""
    users = await db.users.find(
        {"role": {"$in": ["hso", "pod"]}, "is_active": True},
        {"_id": 0, "id": 1, "name": 1, "role": 1}
    ).to_list(500)
    return users

# ============== MONTHLY TARGET MANAGEMENT ==============
@api_router.post("/admin/targets/set")
async def set_monthly_target(data: MonthlyTargetSet, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    """Admin sets monthly target for HSO only"""
    user = await db.users.find_one({"id": data.user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user["role"] != UserRole.HSO.value:
        raise HTTPException(status_code=400, detail="Targets can only be set manually for HSO")
    
    # Upsert target for this user and month
    target_doc = {
        "id": str(uuid.uuid4()),
        "user_id": data.user_id,
        "user_name": user["name"],
        "role": user["role"],
        "month": data.month,
        "target_points": data.target_points,
        "is_auto_calculated": False,
        "created_by": current_user["id"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.targets.update_one(
        {"user_id": data.user_id, "month": data.month},
        {"$set": target_doc},
        upsert=True
    )
    return {"message": f"Target set to {data.target_points} for {user['name']}", "target_id": target_doc["id"]}

@api_router.get("/admin/targets")
async def get_all_targets(month: Optional[str] = None, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    """Get all targets with auto-calculated POD/Supervisor targets"""
    current_month = month or datetime.now(timezone.utc).strftime("%Y-%m")
    
    # Get all HSO targets
    hso_targets = await db.targets.find({"month": current_month, "role": "hso"}, {"_id": 0}).to_list(500)
    
    # Build POD targets (sum of HSOs under each POD)
    pods = await db.users.find({"role": "pod", "is_active": True}, {"_id": 0, "id": 1, "name": 1}).to_list(100)
    pod_targets = []
    for pod in pods:
        hsos_under_pod = await db.users.find({"pod_id": pod["id"], "role": "hso"}, {"_id": 0, "id": 1}).to_list(100)
        hso_ids = [h["id"] for h in hsos_under_pod]
        pod_total = sum(t["target_points"] for t in hso_targets if t["user_id"] in hso_ids)
        pod_targets.append({
            "user_id": pod["id"], "user_name": pod["name"], "role": "pod",
            "month": current_month, "target_points": pod_total, "is_auto_calculated": True
        })
    
    # Build Supervisor targets (sum of PODs under each Supervisor)
    supervisors = await db.users.find({"role": "supervisor", "is_active": True}, {"_id": 0, "id": 1, "name": 1}).to_list(100)
    supervisor_targets = []
    for sup in supervisors:
        pods_under_sup = await db.users.find({"supervisor_id": sup["id"], "role": "pod"}, {"_id": 0, "id": 1}).to_list(100)
        pod_ids = [p["id"] for p in pods_under_sup]
        sup_total = sum(t["target_points"] for t in pod_targets if t["user_id"] in pod_ids)
        supervisor_targets.append({
            "user_id": sup["id"], "user_name": sup["name"], "role": "supervisor",
            "month": current_month, "target_points": sup_total, "is_auto_calculated": True
        })
    
    return {"hso": hso_targets, "pod": pod_targets, "supervisor": supervisor_targets, "month": current_month}

@api_router.get("/admin/targets/hso-list")
async def get_hso_for_targets(current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    """Get list of active HSOs for target setting"""
    users = await db.users.find({"role": "hso", "is_active": True}, {"_id": 0, "id": 1, "name": 1}).to_list(500)
    return users

@api_router.get("/my-target")
async def get_my_target(current_user: dict = Depends(get_current_user)):
    """Get current user's target and achievement for current month"""
    current_month = datetime.now(timezone.utc).strftime("%Y-%m")
    role = current_user["role"]
    
    # Get target
    target_points = 0.0
    if role == UserRole.HSO.value:
        target = await db.targets.find_one({"user_id": current_user["id"], "month": current_month}, {"_id": 0})
        target_points = target["target_points"] if target else 0.0
    elif role == UserRole.POD.value:
        hsos = await db.users.find({"pod_id": current_user["id"], "role": "hso"}, {"_id": 0, "id": 1}).to_list(100)
        hso_ids = [h["id"] for h in hsos]
        hso_targets = await db.targets.find({"user_id": {"$in": hso_ids}, "month": current_month}, {"_id": 0}).to_list(100)
        target_points = sum(t["target_points"] for t in hso_targets)
    elif role == UserRole.SUPERVISOR.value:
        pods = await db.users.find({"supervisor_id": current_user["id"], "role": "pod"}, {"_id": 0, "id": 1}).to_list(100)
        for pod in pods:
            hsos = await db.users.find({"pod_id": pod["id"], "role": "hso"}, {"_id": 0, "id": 1}).to_list(100)
            hso_ids = [h["id"] for h in hsos]
            hso_targets = await db.targets.find({"user_id": {"$in": hso_ids}, "month": current_month}, {"_id": 0}).to_list(100)
            target_points += sum(t["target_points"] for t in hso_targets)
    
    # Get achieved points
    start_of_month = current_month + "-01"
    achieved_pipeline = [
        {"$match": {"user_id": current_user["id"], "date": {"$gte": start_of_month}}},
        {"$group": {"_id": None, "total": {"$sum": "$points"}}}
    ]
    achieved_result = await db.points.aggregate(achieved_pipeline).to_list(1)
    achieved_points = achieved_result[0]["total"] if achieved_result else 0.0
    
    progress = (achieved_points / target_points * 100) if target_points > 0 else 0
    
    return {
        "month": current_month,
        "target_points": target_points,
        "achieved_points": achieved_points,
        "progress_percent": round(progress, 1)
    }

# ============== SEASON MANAGEMENT SYSTEM ==============
@api_router.post("/admin/season/start")
async def start_new_season(data: SeasonStartRequest, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    """Admin starts a new season - snapshots current data, resets points"""
    
    # Get current active season
    current_season = await get_active_season()
    season_start = current_season["start_date"]
    
    # 1. SNAPSHOT: Save all points for current season before closing
    all_users = await db.users.find(
        {"role": {"$in": ["hso", "pod", "supervisor", "manager"]}, "is_active": True},
        {"_id": 0, "id": 1, "name": 1, "role": 1}
    ).to_list(500)
    
    snapshots_created = 0
    for user in all_users:
        # Calculate total points for this user in current season
        total_points = await get_user_points_for_period(user["id"], season_start)
        
        # Create snapshot record for this season
        snapshot = {
            "id": str(uuid.uuid4()),
            "user_id": user["id"],
            "user_name": user["name"],
            "role": user["role"],
            "season_id": current_season["id"],
            "season_name": current_season["name"],
            "total_points": total_points,
            "closed_by": current_user["id"],
            "closed_by_name": current_user["name"],
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.season_snapshots.insert_one(snapshot)
        snapshots_created += 1
    
    # 2. Mark current season as INACTIVE
    await db.seasons.update_one(
        {"id": current_season["id"]},
        {"$set": {
            "is_active": False,
            "end_date": data.start_date,
            "total_users": snapshots_created
        }}
    )
    
    # 3. Create NEW season
    season_count = await db.seasons.count_documents({})
    new_season_name = data.name or f"Season {season_count + 1}"
    
    new_season = {
        "id": str(uuid.uuid4()),
        "name": new_season_name,
        "start_date": data.start_date,
        "end_date": None,
        "is_active": True,
        "created_by": current_user["id"],
        "created_by_name": current_user["name"],
        "created_at": datetime.now(timezone.utc).isoformat(),
        "total_users": 0
    }
    await db.seasons.insert_one(new_season)
    
    return {
        "message": f"New season '{new_season_name}' started from {data.start_date}",
        "previous_season": current_season["name"],
        "new_season": new_season_name,
        "users_snapshot": snapshots_created
    }

@api_router.get("/admin/seasons")
async def get_all_seasons(current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    """Get list of all seasons"""
    seasons = await db.seasons.find({}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return seasons

@api_router.get("/system/active-season")
async def get_system_active_season(current_user: dict = Depends(get_current_user)):
    """Get the current active season - SINGLE SOURCE OF TRUTH"""
    season = await get_active_season()
    return {
        "id": season["id"],
        "name": season["name"],
        "start_date": season["start_date"],
        "is_active": season["is_active"]
    }

@api_router.get("/admin/season/report/{season_id}")
async def get_season_report(season_id: str, role: Optional[str] = None, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    """Get snapshot report for a closed season"""
    season = await db.seasons.find_one({"id": season_id}, {"_id": 0})
    if not season:
        raise HTTPException(status_code=404, detail="Season not found")
    
    query = {"season_id": season_id}
    if role:
        query["role"] = role
    
    snapshots = await db.season_snapshots.find(query, {"_id": 0}).sort("total_points", -1).to_list(500)
    return {
        "season": season,
        "is_closed": not season.get("is_active", True),
        "data": snapshots
    }

@api_router.get("/admin/season/download/{season_id}")
async def download_season_report(season_id: str, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    """Download season report as CSV"""
    season = await db.seasons.find_one({"id": season_id}, {"_id": 0})
    if not season:
        raise HTTPException(status_code=404, detail="Season not found")
    
    snapshots = await db.season_snapshots.find({"season_id": season_id}, {"_id": 0}).sort("role", 1).to_list(500)
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["User Name", "Role", "Total Points", "Season", "Start Date", "End Date"])
    
    for s in snapshots:
        writer.writerow([
            s.get("user_name", ""),
            s.get("role", ""),
            s.get("total_points", 0),
            season.get("name", ""),
            season.get("start_date", ""),
            season.get("end_date", "")
        ])
    
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=season_{season.get('name', 'report')}.csv"}
    )

# Keep legacy month endpoints for backward compatibility (read-only)
@api_router.get("/admin/month/closed")
async def get_closed_months(current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    """Get list of all closed seasons (legacy compatibility)"""
    seasons = await db.seasons.find({"is_active": False}, {"_id": 0}).sort("created_at", -1).to_list(100)
    # Map to old format for frontend compatibility
    return [{"month": s.get("name"), "id": s["id"], "closed_at": s.get("end_date")} for s in seasons]

@api_router.get("/system/active-month")
async def get_system_active_month(current_user: dict = Depends(get_current_user)):
    """Get the current active season (legacy compatibility)"""
    season = await get_active_season()
    return {
        "active_month": season["name"],
        "active_season": season["name"],
        "start_date": season["start_date"]
    }

@api_router.get("/admin/month/is-closed/{month}")
async def check_month_closed(month: str, current_user: dict = Depends(get_current_user)):
    """Check if a season is closed (legacy compatibility)"""
    season = await db.seasons.find_one({"name": month}, {"_id": 0})
    return {"month": month, "is_closed": season is not None and not season.get("is_active", True)}

@api_router.get("/admin/month/report/{month}")
async def get_month_report(month: str, role: Optional[str] = None, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    """Get month report data - uses snapshots for closed months, live data for open"""
    is_closed = await db.closed_months.find_one({"month": month}, {"_id": 0})
    
    if is_closed:
        # Return snapshots for closed months
        query = {"month": month}
        if role and role != "all":
            query["role"] = role
        snapshots = await db.month_snapshots.find(query, {"_id": 0}).sort("user_name", 1).to_list(500)
        return {"month": month, "is_closed": True, "data": snapshots}
    else:
        # Calculate live data for open months
        query = {"is_active": True}
        if role and role != "all":
            query["role"] = role
        else:
            query["role"] = {"$in": ["hso", "pod", "supervisor", "manager"]}
        
        users = await db.users.find(query, {"_id": 0, "id": 1, "name": 1, "role": 1}).to_list(500)
        start_of_month = month + "-01"
        end_of_month = month + "-31"
        
        results = []
        for user in users:
            points_pipeline = [
                {"$match": {"user_id": user["id"], "date": {"$gte": start_of_month, "$lte": end_of_month}}},
                {"$group": {"_id": None, "total": {"$sum": "$points"}}}
            ]
            points_result = await db.points.aggregate(points_pipeline).to_list(1)
            total_points = points_result[0]["total"] if points_result else 0.0
            
            target = await db.targets.find_one({"user_id": user["id"], "month": month}, {"_id": 0})
            target_points = target["target_points"] if target else 0.0
            
            results.append({
                "user_id": user["id"],
                "user_name": user["name"],
                "role": user["role"],
                "month": month,
                "total_points": total_points,
                "target_points": target_points
            })
        
        return {"month": month, "is_closed": False, "data": results}

# ============== POINT REPORT DOWNLOAD ==============
@api_router.get("/admin/reports/download")
async def download_point_report(month: str, role: Optional[str] = None, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    """Download point report as CSV - uses snapshots for closed months"""
    from fastapi.responses import StreamingResponse
    import io
    import csv
    
    # Check if month is closed
    is_closed = await db.closed_months.find_one({"month": month}, {"_id": 0})
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["User Name", "Role", "Total Points", "Target Points", "Month", "Status"])
    
    if is_closed:
        # Use snapshots for closed months
        query = {"month": month}
        if role:
            query["role"] = role
        snapshots = await db.month_snapshots.find(query, {"_id": 0}).sort("user_name", 1).to_list(1000)
        
        for s in snapshots:
            writer.writerow([
                s.get("user_name", ""),
                s.get("role", ""),
                s.get("total_points", 0),
                s.get("target_points", 0),
                s.get("month", ""),
                "Closed"
            ])
    else:
        # Calculate live data for current/open months
        query = {"is_active": True}
        if role:
            query["role"] = role
        else:
            query["role"] = {"$in": ["hso", "pod", "supervisor", "manager"]}
        
        users = await db.users.find(query, {"_id": 0, "id": 1, "name": 1, "role": 1}).to_list(500)
        start_of_month = month + "-01"
        end_of_month = month + "-31"
        
        for user in users:
            # Get points
            points_pipeline = [
                {"$match": {"user_id": user["id"], "date": {"$gte": start_of_month, "$lte": end_of_month}}},
                {"$group": {"_id": None, "total": {"$sum": "$points"}}}
            ]
            points_result = await db.points.aggregate(points_pipeline).to_list(1)
            total_points = points_result[0]["total"] if points_result else 0.0
            
            # Get target
            target = await db.targets.find_one({"user_id": user["id"], "month": month}, {"_id": 0})
            target_points = target["target_points"] if target else 0.0
            
            writer.writerow([
                user.get("name", ""),
                user.get("role", ""),
                total_points,
                target_points,
                month,
                "Open"
            ])
    
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=point_report_{month}.csv"}
    )

# ============== BOOKINGS ==============
@api_router.get("/follow-ups")
async def get_follow_ups(current_user: dict = Depends(get_current_user)):
    """Get follow-ups from surveys with follow_up_required=True"""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    next_week = (datetime.now(timezone.utc) + timedelta(days=7)).strftime("%Y-%m-%d")
    
    subordinate_ids = await get_all_subordinate_ids(current_user)
    query = {"follow_up_required": True, "follow_up_date": {"$lte": next_week}}
    if subordinate_ids:
        query["created_by"] = {"$in": subordinate_ids}
    
    all_follow_ups = await db.surveys.find(query, {"_id": 0}).sort("follow_up_date", 1).to_list(500)
    
    todays = [f for f in all_follow_ups if f.get("follow_up_date") == today]
    upcoming = [f for f in all_follow_ups if f.get("follow_up_date") and f["follow_up_date"] > today]
    overdue = [f for f in all_follow_ups if f.get("follow_up_date") and f["follow_up_date"] < today]
    
    return {
        "today": todays,
        "upcoming": upcoming,
        "overdue": overdue,
        "total_count": len(all_follow_ups)
    }

# ============== BOOKINGS ==============
@api_router.post("/bookings", response_model=BookingResponse, status_code=201)
async def create_booking(booking: BookingCreate, current_user: dict = Depends(get_current_user)):
    # Fetch products and calculate total points
    products = []
    total_points = 0
    for pid in booking.product_ids:
        product = await db.products.find_one({"id": pid, "is_active": True}, {"_id": 0})
        if product:
            products.append({
                "product_id": product["id"],
                "product_name": product["name"],
                "point_value": product["point_value"]
            })
            total_points += product["point_value"]
    
    if not products:
        raise HTTPException(status_code=400, detail="No valid products selected")
    
    booking_doc = {
        "id": str(uuid.uuid4()),
        "customer_name": booking.customer_name,
        "phone": booking.phone,
        "booking_date": booking.booking_date,
        "products": products,
        "total_points": total_points,
        "status": BookingStatus.BOOKED.value,
        "created_by": current_user["id"],
        "created_by_name": current_user["name"],
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": None
    }
    await db.bookings.insert_one(booking_doc)
    
    await mark_attendance(current_user["id"], current_user["name"], "booking")
    await add_points(current_user["id"], current_user["name"], "booking_created", total_points, booking_doc["id"])
    
    return BookingResponse(**{k: v for k, v in booking_doc.items() if k != "_id"})

@api_router.get("/bookings", response_model=List[BookingResponse])
async def get_bookings(current_user: dict = Depends(get_current_user)):
    subordinate_ids = await get_all_subordinate_ids(current_user)
    query = {}
    if subordinate_ids:
        query["created_by"] = {"$in": subordinate_ids}
    
    bookings = await db.bookings.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [BookingResponse(**b) for b in bookings]

@api_router.patch("/bookings/{booking_id}", response_model=BookingResponse)
async def update_booking_status(booking_id: str, update: BookingUpdate, current_user: dict = Depends(get_current_user)):
    booking = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    
    # Status change points
    status_points = {"sample_collected": 5, "report_ready": 7}
    extra_points = status_points.get(update.status.value, 0)
    if extra_points > 0:
        await add_points(current_user["id"], current_user["name"], update.status.value, extra_points, booking_id)
    
    await db.bookings.update_one(
        {"id": booking_id},
        {"$set": {"status": update.status.value, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    updated = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
    return BookingResponse(**updated)

# ============== SIMPLIFIED POINTS SYSTEM ==============
# Single "points" field in users collection - Admin edits directly
# Aggregation: HSO = exact value, POD = own + HSOs, Supervisor = sum of PODs, Admin = sum of all

async def get_user_points(user_id: str) -> float:
    """Get the single points value from users collection"""
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "points": 1})
    return float(user.get("points", 0)) if user else 0.0

async def get_pod_total_points(pod_id: str) -> float:
    """POD points = own points + SUM of HSOs under POD"""
    pod_points = await get_user_points(pod_id)
    hsos = await db.users.find({"pod_id": pod_id, "role": "hso", "is_active": True}, {"_id": 0, "id": 1}).to_list(100)
    for hso in hsos:
        pod_points += await get_user_points(hso["id"])
    return pod_points

async def get_supervisor_total_points(supervisor_id: str) -> float:
    """Supervisor points = SUM of POD totals under Supervisor"""
    total = 0.0
    pods = await db.users.find({"supervisor_id": supervisor_id, "role": "pod", "is_active": True}, {"_id": 0, "id": 1}).to_list(100)
    for pod in pods:
        total += await get_pod_total_points(pod["id"])
    return total

@api_router.get("/my-points")
async def get_my_points(current_user: dict = Depends(get_current_user)):
    """User sees their exact points value set by Admin"""
    points = await get_user_points(current_user["id"])
    return {"points": points}

@api_router.get("/pod/team-points")
async def get_pod_team_points(current_user: dict = Depends(require_roles(UserRole.POD))):
    """POD sees own + HSOs with aggregated total"""
    hso_list = await db.users.find(
        {"pod_id": current_user["id"], "role": "hso", "is_active": True},
        {"_id": 0, "id": 1, "name": 1, "points": 1}
    ).to_list(100)
    
    team_data = []
    for hso in hso_list:
        team_data.append({
            "user_id": hso["id"],
            "user_name": hso["name"],
            "points": float(hso.get("points", 0))
        })
    
    # POD total = own + HSOs
    your_point = await get_pod_total_points(current_user["id"])
    
    return {"team": team_data, "your_point": your_point}

@api_router.get("/supervisor/team-points")
async def get_supervisor_team_points(current_user: dict = Depends(require_roles(UserRole.SUPERVISOR))):
    """Supervisor sees PODs with aggregated totals"""
    pod_list = await db.users.find(
        {"supervisor_id": current_user["id"], "role": "pod", "is_active": True},
        {"_id": 0, "id": 1, "name": 1}
    ).to_list(100)
    
    team_data = []
    for pod in pod_list:
        hso_count = await db.users.count_documents({"pod_id": pod["id"], "role": "hso", "is_active": True})
        pod_total = await get_pod_total_points(pod["id"])
        team_data.append({
            "user_id": pod["id"],
            "user_name": pod["name"],
            "hso_count": hso_count,
            "points": pod_total
        })
    
    # Supervisor total = sum of all PODs
    your_point = await get_supervisor_total_points(current_user["id"])
    
    return {"team": team_data, "your_point": your_point}

@api_router.get("/admin/points-report")
async def get_admin_points_report(current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.MANAGER))):
    """Admin sees all users with their points - simplified single value"""
    result = {"hso": [], "pod": [], "supervisor": [], "total_points": 0.0}
    
    # Get HSOs with their points
    hsos = await db.users.find({"role": "hso", "is_active": True}, {"_id": 0, "id": 1, "name": 1, "points": 1}).to_list(500)
    for u in hsos:
        result["hso"].append({"user_id": u["id"], "user_name": u["name"], "points": float(u.get("points", 0))})
    
    # Get PODs with aggregated points
    pods = await db.users.find({"role": "pod", "is_active": True}, {"_id": 0, "id": 1, "name": 1}).to_list(500)
    for u in pods:
        pod_total = await get_pod_total_points(u["id"])
        result["pod"].append({"user_id": u["id"], "user_name": u["name"], "points": pod_total})
    
    # Get Supervisors with aggregated points
    supervisors = await db.users.find({"role": "supervisor", "is_active": True}, {"_id": 0, "id": 1, "name": 1}).to_list(500)
    for u in supervisors:
        sup_total = await get_supervisor_total_points(u["id"])
        result["supervisor"].append({"user_id": u["id"], "user_name": u["name"], "points": sup_total})
        result["total_points"] += sup_total
    
    return result
    
    pod_list = await db.users.find(
        {"supervisor_id": current_user["id"], "role": "pod", "is_active": True},
        {"_id": 0, "id": 1, "name": 1}
    ).to_list(100)
    
    team_data = []
    supervisor_today_total = 0
    supervisor_season_total = 0
    
    for pod in pod_list:
        # Get POD's total including their HSOs
        hso_ids = await get_hso_ids_for_pod(pod["id"])
        all_ids = hso_ids + [pod["id"]]
        
        today_points = 0
        season_points = 0
        for uid in all_ids:
            today_points += await get_user_points_for_period(uid, today, today)
            season_points += await get_user_points_for_period(uid, season_start)
        
        supervisor_today_total += today_points
        supervisor_season_total += season_points
        
        team_data.append({
            "user_id": pod["id"],
            "user_name": pod["name"],
            "today_points": today_points,
            "monthly_points": season_points,  # Keep name for compatibility
            "hso_count": len(hso_ids)
        })
    
    return {
        "team": team_data,
        "supervisor_aggregate": {
            "today_total": supervisor_today_total,
            "monthly_total": supervisor_season_total,
            "target": MONTHLY_TARGETS["supervisor"],
            "pod_count": len(pod_list)
        }
    }

@api_router.get("/admin/points-report")
async def get_admin_points_report(current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.MANAGER))):
    """Super Admin sees full breakdown by HSO, POD, Supervisor for active SEASON"""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    season_start = await get_season_start_date()
    
    result = {"hso": [], "pod": [], "supervisor": [], "totals": {"today": 0, "monthly": 0}}
    
    for role in ["hso", "pod", "supervisor"]:
        users = await db.users.find({"role": role, "is_active": True}, {"_id": 0, "id": 1, "name": 1}).to_list(500)
        for u in users:
            today_pts = await get_user_points_for_period(u["id"], today, today)
            season_pts = await get_user_points_for_period(u["id"], season_start)
            result[role].append({
                "user_id": u["id"],
                "user_name": u["name"],
                "today_points": today_pts,
                "monthly_points": season_pts,
                "target": MONTHLY_TARGETS[role]
            })
            result["totals"]["today"] += today_pts
            result["totals"]["monthly"] += season_pts
    
    return result

# ============== DASHBOARD STATS ==============
@api_router.get("/dashboard/stats")
async def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    season_start = await get_season_start_date()
    
    subordinate_ids = await get_all_subordinate_ids(current_user)
    query = {}
    if subordinate_ids:
        query["created_by"] = {"$in": subordinate_ids}
    
    today_surveys = await db.surveys.count_documents({**query, "created_at": {"$regex": f"^{today}"}})
    today_bookings = await db.bookings.count_documents({**query, "created_at": {"$regex": f"^{today}"}})
    monthly_surveys = await db.surveys.count_documents({**query, "created_at": {"$gte": start_of_month}})
    monthly_bookings = await db.bookings.count_documents({**query, "created_at": {"$gte": start_of_month}})
    
    booked = await db.bookings.count_documents({**query, "status": "booked"})
    sample_collected = await db.bookings.count_documents({**query, "status": "sample_collected"})
    report_ready = await db.bookings.count_documents({**query, "status": "report_ready"})
    
    # Follow-ups
    follow_up_today = await db.surveys.count_documents({
        **query, "follow_up_required": True, "follow_up_date": today
    })
    
    stats = {
        "today": {"surveys": today_surveys, "bookings": today_bookings, "total_activities": today_surveys + today_bookings},
        "monthly": {"surveys": monthly_surveys, "bookings": monthly_bookings, "total_activities": monthly_surveys + monthly_bookings},
        "booking_status": {"booked": booked, "sample_collected": sample_collected, "report_ready": report_ready},
        "follow_ups_today": follow_up_today
    }
    
    # Team counts
    if current_user["role"] == UserRole.POD.value:
        stats["team"] = {"hsos": await db.users.count_documents({"pod_id": current_user["id"], "is_active": True})}
    elif current_user["role"] == UserRole.SUPERVISOR.value:
        pod_count = await db.users.count_documents({"supervisor_id": current_user["id"], "is_active": True})
        pod_ids = await get_pod_ids_for_supervisor(current_user["id"])
        hso_count = await db.users.count_documents({"pod_id": {"$in": pod_ids}, "is_active": True})
        stats["team"] = {"pods": pod_count, "hsos": hso_count}
    elif current_user["role"] in [UserRole.MANAGER.value, UserRole.SUPER_ADMIN.value]:
        stats["team"] = {
            "supervisors": await db.users.count_documents({"role": "supervisor", "is_active": True}),
            "pods": await db.users.count_documents({"role": "pod", "is_active": True}),
            "hsos": await db.users.count_documents({"role": "hso", "is_active": True})
        }
    
    return stats

# ============== USERS (Role-based visibility) ==============
@api_router.get("/users", response_model=List[UserResponse])
async def get_users(role: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {"is_active": True}
    if role:
        query["role"] = role
    
    if current_user["role"] == UserRole.HSO.value:
        raise HTTPException(status_code=403, detail="Access denied")
    elif current_user["role"] == UserRole.POD.value:
        query["pod_id"] = current_user["id"]
        query["role"] = "hso"
    elif current_user["role"] == UserRole.SUPERVISOR.value:
        pod_ids = await get_pod_ids_for_supervisor(current_user["id"])
        query["$or"] = [
            {"supervisor_id": current_user["id"]},
            {"pod_id": {"$in": pod_ids}}
        ]
    
    users = await db.users.find(query, {"_id": 0, "password": 0}).to_list(1000)
    return [UserResponse(**u) for u in users]

@api_router.post("/users/assign")
async def assign_user(assignment: UserAssignment, current_user: dict = Depends(require_roles(UserRole.SUPERVISOR, UserRole.MANAGER, UserRole.SUPER_ADMIN))):
    user = await db.users.find_one({"id": assignment.user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    update = {}
    if user["role"] == UserRole.HSO.value:
        update["pod_id"] = assignment.target_id
    elif user["role"] == UserRole.POD.value:
        update["supervisor_id"] = assignment.target_id
    elif user["role"] == UserRole.SUPERVISOR.value:
        update["leader_id"] = assignment.target_id
    
    await db.users.update_one({"id": assignment.user_id}, {"$set": update})
    return {"message": "User assigned successfully"}

# ============== HIERARCHICAL TREE VIEW (READ-ONLY) ==============
async def get_user_survey_count(user_id: str):
    """Get survey count for a user (only HSO and POD can submit surveys)"""
    return await db.surveys.count_documents({"created_by": user_id})

async def get_user_points(user_id: str, start_of_month: str):
    """Get aggregated points for a user"""
    points_pipeline = [
        {"$match": {"user_id": user_id, "date": {"$gte": start_of_month}}},
        {"$group": {"_id": None, "total": {"$sum": "$points"}}}
    ]
    points_result = await db.points.aggregate(points_pipeline).to_list(1)
    return points_result[0]["total"] if points_result else 0

async def build_hso_node(hso: dict, start_of_month: str):
    """Build HSO node with stats"""
    survey_count = await get_user_survey_count(hso["id"])
    monthly_points = await get_user_points(hso["id"], start_of_month)
    return {
        "id": hso["id"],
        "name": hso["name"],
        "role": "hso",
        "survey_count": survey_count,
        "monthly_points": monthly_points,
        "children": []
    }

async def build_pod_node(pod: dict, start_of_month: str, include_children: bool = True):
    """Build POD node with HSOs - POD can submit surveys"""
    pod_survey_count = await get_user_survey_count(pod["id"])
    pod_points = await get_user_points(pod["id"], start_of_month)
    node = {
        "id": pod["id"],
        "name": pod["name"],
        "role": "pod",
        "survey_count": pod_survey_count,
        "monthly_points": pod_points,
        "children": []
    }
    
    if include_children:
        hsos = await db.users.find(
            {"pod_id": pod["id"], "role": "hso", "is_active": True},
            {"_id": 0, "id": 1, "name": 1}
        ).to_list(100)
        for hso in hsos:
            hso_node = await build_hso_node(hso, start_of_month)
            node["children"].append(hso_node)
            # Aggregate: add children's surveys and points to parent
            node["survey_count"] += hso_node["survey_count"]
            node["monthly_points"] += hso_node["monthly_points"]
    
    node["assigned_count"] = len(node["children"])
    return node

async def build_supervisor_node(supervisor: dict, start_of_month: str, include_children: bool = True):
    """Build Supervisor node with PODs - Supervisor cannot submit surveys"""
    supervisor_points = await get_user_points(supervisor["id"], start_of_month)
    node = {
        "id": supervisor["id"],
        "name": supervisor["name"],
        "role": "supervisor",
        "survey_count": 0,  # Supervisor doesn't submit surveys
        "monthly_points": supervisor_points,
        "children": []
    }
    
    if include_children:
        pods = await db.users.find(
            {"supervisor_id": supervisor["id"], "role": "pod", "is_active": True},
            {"_id": 0, "id": 1, "name": 1}
        ).to_list(100)
        for pod in pods:
            pod_node = await build_pod_node(pod, start_of_month)
            node["children"].append(pod_node)
            # Aggregate: add children's surveys and points
            node["survey_count"] += pod_node["survey_count"]
            node["monthly_points"] += pod_node["monthly_points"]
    
    node["assigned_count"] = len(node["children"])
    return node

async def build_leader_node(leader: dict, start_of_month: str, include_children: bool = True):
    """Build Leader node with Supervisors - Leader cannot submit surveys"""
    leader_points = await get_user_points(leader["id"], start_of_month)
    node = {
        "id": leader["id"],
        "name": leader["name"],
        "role": "manager",  # backend role stays "manager"
        "survey_count": 0,  # Leader doesn't submit surveys
        "monthly_points": leader_points,
        "children": []
    }
    
    if include_children:
        supervisors = await db.users.find(
            {"leader_id": leader["id"], "role": "supervisor", "is_active": True},
            {"_id": 0, "id": 1, "name": 1}
        ).to_list(100)
        for sup in supervisors:
            sup_node = await build_supervisor_node(sup, start_of_month)
            node["children"].append(sup_node)
            # Aggregate: add children's surveys and points
            node["survey_count"] += sup_node["survey_count"]
            node["monthly_points"] += sup_node["monthly_points"]
    
    node["assigned_count"] = len(node["children"])
    return node

@api_router.get("/team-tree")
async def get_team_tree(current_user: dict = Depends(get_current_user)):
    """Hierarchical tree view based on role - uses ACTIVE SEASON"""
    season_start = await get_season_start_date()
    role = current_user["role"]
    
    if role == UserRole.HSO.value:
        raise HTTPException(status_code=403, detail="HSOs cannot view team tree")
    
    # POD: sees HSOs under them
    if role == UserRole.POD.value:
        pod_node = await build_pod_node(current_user, season_start)
        return {"tree": [pod_node], "role": "pod"}
    
    # Supervisor: sees POD → HSO tree
    if role == UserRole.SUPERVISOR.value:
        supervisor_node = await build_supervisor_node(current_user, season_start)
        return {"tree": [supervisor_node], "role": "supervisor"}
    
    # Leader (Manager): sees Supervisor → POD → HSO tree under them
    if role == UserRole.MANAGER.value:
        leader_node = await build_leader_node(current_user, season_start)
        return {"tree": [leader_node], "role": "manager"}
    
    # Super Admin: sees full Leader → Supervisor → POD → HSO tree
    if role == UserRole.SUPER_ADMIN.value:
        tree = []
        
        # Get all Leaders with their trees
        leaders = await db.users.find(
            {"role": "manager", "is_active": True},
            {"_id": 0, "id": 1, "name": 1}
        ).to_list(100)
        for leader in leaders:
            leader_node = await build_leader_node(leader, season_start)
            tree.append(leader_node)
        
        # Get unassigned Supervisors (no leader)
        unassigned_supervisors = await db.users.find(
            {"role": "supervisor", "is_active": True, "$or": [{"leader_id": None}, {"leader_id": ""}, {"leader_id": {"$exists": False}}]},
            {"_id": 0, "id": 1, "name": 1}
        ).to_list(100)
        for sup in unassigned_supervisors:
            sup_node = await build_supervisor_node(sup, season_start)
            sup_node["unassigned"] = True
            tree.append(sup_node)
        
        # Get unassigned PODs (no supervisor)
        unassigned_pods = await db.users.find(
            {"role": "pod", "is_active": True, "$or": [{"supervisor_id": None}, {"supervisor_id": ""}]},
            {"_id": 0, "id": 1, "name": 1}
        ).to_list(100)
        for pod in unassigned_pods:
            pod_node = await build_pod_node(pod, season_start)
            pod_node["unassigned"] = True
            tree.append(pod_node)
        
        # Get unassigned HSOs (no pod)
        unassigned_hsos = await db.users.find(
            {"role": "hso", "is_active": True, "$or": [{"pod_id": None}, {"pod_id": ""}]},
            {"_id": 0, "id": 1, "name": 1}
        ).to_list(100)
        for hso in unassigned_hsos:
            hso_node = await build_hso_node(hso, start_of_month)
            hso_node["unassigned"] = True
            tree.append(hso_node)
        
        return {"tree": tree, "role": "super_admin"}
    
    return {"tree": [], "role": role}

# ============== OFFERS (SUPER ADMIN creates, all view) ==============
@api_router.post("/offers", response_model=OfferResponse, status_code=201)
async def create_offer(offer: OfferCreate, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    offer_doc = {
        "id": str(uuid.uuid4()),
        **offer.model_dump(),
        "created_by": current_user["id"],
        "created_by_name": current_user["name"],
        "created_at": datetime.now(timezone.utc).isoformat(),
        "is_active": True
    }
    await db.offers.insert_one(offer_doc)
    return OfferResponse(**{k: v for k, v in offer_doc.items() if k != "_id"})

@api_router.get("/offers", response_model=List[OfferResponse])
async def get_offers(current_user: dict = Depends(get_current_user)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    if current_user["role"] != UserRole.SUPER_ADMIN.value:
        query = {"is_active": True, "valid_from": {"$lte": today}, "valid_till": {"$gte": today}}
    else:
        query = {}
    offers = await db.offers.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return [OfferResponse(**o) for o in offers]

@api_router.put("/offers/{offer_id}", response_model=OfferResponse)
async def update_offer(offer_id: str, offer: OfferCreate, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    await db.offers.update_one({"id": offer_id}, {"$set": offer.model_dump()})
    updated = await db.offers.find_one({"id": offer_id}, {"_id": 0})
    return OfferResponse(**updated)

@api_router.delete("/offers/{offer_id}")
async def delete_offer(offer_id: str, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    await db.offers.delete_one({"id": offer_id})
    return {"message": "Offer deleted successfully"}

# ============== TRAINING VIDEOS (SUPER ADMIN creates, all view) ==============
@api_router.post("/training-videos", response_model=TrainingVideoResponse, status_code=201)
async def create_training_video(video: TrainingVideoCreate, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    video_doc = {
        "id": str(uuid.uuid4()),
        **video.model_dump(),
        "created_by": current_user["id"],
        "created_by_name": current_user["name"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.training_videos.insert_one(video_doc)
    return TrainingVideoResponse(**{k: v for k, v in video_doc.items() if k != "_id"})

@api_router.get("/training-videos", response_model=List[TrainingVideoResponse])
async def get_training_videos(current_user: dict = Depends(get_current_user)):
    videos = await db.training_videos.find({}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return [TrainingVideoResponse(**v) for v in videos]

@api_router.delete("/training-videos/{video_id}")
async def delete_training_video(video_id: str, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    await db.training_videos.delete_one({"id": video_id})
    return {"message": "Training video deleted successfully"}

# ============== TOP PERFORMERS (SUPER ADMIN manages, all view) ==============
@api_router.post("/performers", response_model=PerformerResponse, status_code=201)
async def create_performer(performer: PerformerCreate, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    user = await db.users.find_one({"id": performer.user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    month_start = performer.month + "-01"
    month_parts = performer.month.split("-")
    year, month = int(month_parts[0]), int(month_parts[1])
    month_end = f"{year}-{month + 1:02d}-01" if month < 12 else f"{year + 1}-01-01"
    total_points = await get_user_points_for_period(performer.user_id, month_start, month_end)
    
    performer_doc = {
        "id": str(uuid.uuid4()),
        "user_id": performer.user_id,
        "user_name": user["name"],
        "role": performer.role,
        "month": performer.month,
        "rank": performer.rank,
        "total_points": total_points,
        "photo_url": performer.photo_url,
        "badge": performer.badge or "Star Performer",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.performers.insert_one(performer_doc)
    return PerformerResponse(**{k: v for k, v in performer_doc.items() if k != "_id"})

@api_router.get("/performers", response_model=List[PerformerResponse])
async def get_performers(month: Optional[str] = None, role: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    try:
        query = {}
        if month:
            query["month"] = month
        if role:
            query["role"] = role
        performers = await db.performers.find(query, {"_id": 0}).sort([("month", -1), ("rank", 1)]).to_list(100)
        result = []
        for p in performers:
            # Ensure required fields have defaults
            p.setdefault("rank", 0)
            p.setdefault("total_points", 0)
            p.setdefault("created_at", "")
            result.append(PerformerResponse(**p))
        return result
    except Exception as e:
        logger.error(f"Error fetching performers: {e}")
        return []

@api_router.get("/performers/top10")
async def get_top10_performers(month: str, current_user: dict = Depends(get_current_user)):
    """Get top 10 for each role for a given month"""
    result = {}
    for role in ["hso", "pod", "supervisor"]:
        performers = await db.performers.find(
            {"month": month, "role": role}, {"_id": 0}
        ).sort("rank", 1).limit(10).to_list(10)
        result[role] = [PerformerResponse(**p) for p in performers]
    return result

@api_router.get("/performers/auto-detect")
async def auto_detect_top_performers(month: str, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    """Auto-detect top 10 performers by points for each role"""
    month_start = month + "-01"
    month_parts = month.split("-")
    year, m = int(month_parts[0]), int(month_parts[1])
    month_end = f"{year}-{m + 1:02d}-01" if m < 12 else f"{year + 1}-01-01"
    
    result = {}
    for role in ["hso", "pod", "supervisor"]:
        users = await db.users.find({"role": role, "is_active": True}, {"_id": 0, "id": 1, "name": 1}).to_list(500)
        user_points = []
        for u in users:
            points = await get_user_points_for_period(u["id"], month_start, month_end)
            user_points.append({"user_id": u["id"], "user_name": u["name"], "total_points": points})
        user_points.sort(key=lambda x: x["total_points"], reverse=True)
        result[role] = user_points[:10]
    return result

@api_router.delete("/performers/{performer_id}")
async def delete_performer(performer_id: str, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    await db.performers.delete_one({"id": performer_id})
    return {"message": "Performer removed successfully"}

# ============== REPORTS EXPORT ==============
@api_router.get("/reports/export")
async def export_reports(report_type: str = "surveys", start_date: Optional[str] = None, end_date: Optional[str] = None, current_user: dict = Depends(require_roles(UserRole.SUPERVISOR, UserRole.MANAGER, UserRole.SUPER_ADMIN))):
    query = {}
    if start_date:
        query["created_at"] = {"$gte": start_date}
    if end_date:
        if "created_at" in query:
            query["created_at"]["$lte"] = end_date + "T23:59:59"
        else:
            query["created_at"] = {"$lte": end_date + "T23:59:59"}
    
    subordinate_ids = await get_all_subordinate_ids(current_user)
    if subordinate_ids:
        query["created_by"] = {"$in": subordinate_ids}
    
    output = io.StringIO()
    writer = csv.writer(output)
    
    if report_type == "surveys":
        writer.writerow(["ID", "Name", "Phone", "Age", "Camp Date", "Camp Area", "BP", "HR", "Weight", "Height", "Follow-up", "Created By", "Created At"])
        surveys = await db.surveys.find(query, {"_id": 0}).to_list(10000)
        for s in surveys:
            writer.writerow([s["id"], s["name"], s["phone"], s["age"], s.get("camp_date", ""), s.get("camp_area", ""), s.get("blood_pressure", ""), s.get("heart_rate", ""), s.get("weight", ""), s.get("height", ""), s.get("follow_up_required", False), s["created_by_name"], s["created_at"]])
    elif report_type == "bookings":
        writer.writerow(["ID", "Customer", "Phone", "Booking Date", "Products", "Total Points", "Status", "Created By", "Created At"])
        bookings = await db.bookings.find(query, {"_id": 0}).to_list(10000)
        for b in bookings:
            products = ", ".join([p["product_name"] for p in b.get("products", [])])
            writer.writerow([b["id"], b["customer_name"], b["phone"], b["booking_date"], products, b.get("total_points", 0), b["status"], b["created_by_name"], b["created_at"]])
    elif report_type == "points":
        writer.writerow(["User ID", "User Name", "Activity", "Points", "Date", "Created At"])
        points = await db.points.find(query, {"_id": 0}).to_list(10000)
        for p in points:
            writer.writerow([p["user_id"], p["user_name"], p["activity_type"], p["points"], p["date"], p["created_at"]])
    
    output.seek(0)
    return StreamingResponse(iter([output.getvalue()]), media_type="text/csv", headers={"Content-Disposition": f"attachment; filename={report_type}_report.csv"})

# ============== ATTENDANCE ==============
@api_router.get("/attendance", response_model=List[AttendanceResponse])
async def get_attendance(date: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {}
    if date:
        query["date"] = date
    subordinate_ids = await get_all_subordinate_ids(current_user)
    if subordinate_ids:
        query["user_id"] = {"$in": subordinate_ids}
    attendance = await db.attendance.find(query, {"_id": 0}).sort("check_in_time", -1).to_list(1000)
    return [AttendanceResponse(**a) for a in attendance]

# ============== SEED DATA ==============
@api_router.post("/seed")
async def seed_data():
    existing = await db.users.find_one({"username": "superadmin"})
    if existing:
        return {"message": "Data already seeded"}
    
    # Super Admin
    super_admin = {
        "id": str(uuid.uuid4()),
        "username": "superadmin",
        "password": hash_password("admin123"),
        "name": "System Administrator",
        "mobile": "9999999999",
        "role": UserRole.SUPER_ADMIN.value,
        "supervisor_id": None,
        "pod_id": None,
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(super_admin)
    
    # Manager
    manager = {
        "id": str(uuid.uuid4()),
        "username": "manager1",
        "password": hash_password("manager123"),
        "name": "Rajesh Kumar",
        "mobile": "9876543210",
        "role": UserRole.MANAGER.value,
        "supervisor_id": None,
        "pod_id": None,
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(manager)
    
    # Supervisor
    supervisor = {
        "id": str(uuid.uuid4()),
        "username": "supervisor1",
        "password": hash_password("super123"),
        "name": "Priya Sharma",
        "mobile": "9876543211",
        "role": UserRole.SUPERVISOR.value,
        "supervisor_id": None,
        "pod_id": None,
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(supervisor)
    
    # POD
    pod = {
        "id": str(uuid.uuid4()),
        "username": "pod1",
        "password": hash_password("pod123"),
        "name": "Amit Patel",
        "mobile": "9876543212",
        "role": UserRole.POD.value,
        "supervisor_id": supervisor["id"],
        "pod_id": None,
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(pod)
    
    # HSO
    hso = {
        "id": str(uuid.uuid4()),
        "username": "hso1",
        "password": hash_password("hso123"),
        "name": "Sunita Devi",
        "mobile": "9876543213",
        "role": UserRole.HSO.value,
        "supervisor_id": None,
        "pod_id": pod["id"],
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(hso)
    
    # Products
    products = [
        {"id": str(uuid.uuid4()), "name": "Complete Blood Count", "price": 500, "point_value": 5, "category": "blood_test", "is_active": True, "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": str(uuid.uuid4()), "name": "Lipid Profile", "price": 800, "point_value": 8, "category": "blood_test", "is_active": True, "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": str(uuid.uuid4()), "name": "Thyroid Panel", "price": 600, "point_value": 6, "category": "blood_test", "is_active": True, "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": str(uuid.uuid4()), "name": "Full Body Checkup", "price": 2500, "point_value": 25, "category": "health_checkup", "is_active": True, "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": str(uuid.uuid4()), "name": "Diabetes Screening", "price": 400, "point_value": 4, "category": "screening", "is_active": True, "created_at": datetime.now(timezone.utc).isoformat()},
    ]
    await db.products.insert_many(products)
    
    # Sample Offer
    offer = {
        "id": str(uuid.uuid4()),
        "title": "Health Camp Bonus",
        "description": "Extra rewards for health camp activities this month!",
        "valid_from": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "valid_till": (datetime.now(timezone.utc) + timedelta(days=30)).strftime("%Y-%m-%d"),
        "created_by": super_admin["id"],
        "created_by_name": super_admin["name"],
        "created_at": datetime.now(timezone.utc).isoformat(),
        "is_active": True
    }
    await db.offers.insert_one(offer)
    
    # Sample Training Video
    video = {
        "id": str(uuid.uuid4()),
        "title": "Health Survey Best Practices",
        "video_url": "https://www.youtube.com/embed/dQw4w9WgXcQ",
        "description": "Learn effective health survey techniques",
        "created_by": super_admin["id"],
        "created_by_name": super_admin["name"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.training_videos.insert_one(video)
    
    return {
        "message": "Seed data created",
        "users": {
            "super_admin": {"username": "superadmin", "password": "admin123"},
            "manager": {"username": "manager1", "password": "manager123"},
            "supervisor": {"username": "supervisor1", "password": "super123"},
            "pod": {"username": "pod1", "password": "pod123"},
            "hso": {"username": "hso1", "password": "hso123"}
        }
    }

@api_router.get("/")
async def root():
    return {"message": "Orgalive Health API"}

# ============== SUPPORT MESSAGES ==============
@api_router.post("/support/send")
async def send_support_message(data: SupportMessageCreate, current_user: dict = Depends(get_current_user)):
    """User sends a support message to Admin"""
    message_doc = {
        "id": str(uuid.uuid4()),
        "sender_id": current_user["id"],
        "sender_name": current_user["name"],
        "sender_role": current_user["role"],
        "subject": data.subject,
        "message": data.message,
        "status": "OPEN",
        "admin_reply": None,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "replied_at": None
    }
    await db.support_messages.insert_one(message_doc)
    return {"message": "Support message sent successfully", "message_id": message_doc["id"]}

@api_router.get("/support/my-messages")
async def get_my_support_messages(current_user: dict = Depends(get_current_user)):
    """User views only their own support messages"""
    messages = await db.support_messages.find(
        {"sender_id": current_user["id"]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    return messages

@api_router.get("/admin/support/inbox")
async def get_support_inbox(status: Optional[str] = None, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    """Admin views all support messages"""
    query = {}
    if status:
        query["status"] = status
    messages = await db.support_messages.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    return messages

@api_router.post("/admin/support/reply")
async def reply_to_support_message(data: SupportMessageReply, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    """Admin replies to a support message"""
    message = await db.support_messages.find_one({"id": data.message_id}, {"_id": 0})
    if not message:
        raise HTTPException(status_code=404, detail="Message not found")
    
    await db.support_messages.update_one(
        {"id": data.message_id},
        {"$set": {
            "admin_reply": data.reply,
            "status": data.status,
            "replied_at": datetime.now(timezone.utc).isoformat(),
            "replied_by": current_user["id"],
            "replied_by_name": current_user["name"]
        }}
    )
    return {"message": "Reply sent successfully"}

@api_router.patch("/admin/support/{message_id}/status")
async def update_support_status(message_id: str, status: str, current_user: dict = Depends(require_roles(UserRole.SUPER_ADMIN))):
    """Admin updates message status"""
    if status not in ["OPEN", "REPLIED", "CLOSED"]:
        raise HTTPException(status_code=400, detail="Invalid status")
    
    await db.support_messages.update_one(
        {"id": message_id},
        {"$set": {"status": status}}
    )
    return {"message": "Status updated"}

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
