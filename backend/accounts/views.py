from django.contrib.auth import authenticate
from django.db import transaction
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.response import Response
from rest_framework.views import APIView

from core.exceptions import ApiError
from core.permissions import IsAuthenticatedApi, IsAuthor

from .models import AuthorProfile, User
from .serializers import (
    AuthorProfileSerializer,
    ChangePasswordSerializer,
    LoginSerializer,
    RegisterSerializer,
    UserSerializer,
)


class RegisterView(APIView):
    schema_serializer = RegisterSerializer
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        ser = RegisterSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        if User.objects.filter(email=data["email"]).exists():
            raise ApiError(409, "EMAIL_TAKEN", "This email is already registered.")
        with transaction.atomic():
            user = User.objects.create_user(
                email=data["email"],
                password=data["password"],
                display_name=data["display_name"],
                role=data["role"],
            )
            if user.role == User.Role.AUTHOR:
                AuthorProfile.objects.create(user=user, pen_name=user.display_name)
            token = Token.objects.create(user=user)
        return Response({"user": UserSerializer(user).data, "token": token.key}, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    schema_serializer = LoginSerializer
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        ser = LoginSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = authenticate(
            request,
            email=ser.validated_data["email"].strip().lower(),
            password=ser.validated_data["password"],
        )
        if user is None or not user.is_active:
            raise ApiError(401, "INVALID_CREDENTIALS", "Invalid email or password.")
        token, _ = Token.objects.get_or_create(user=user)
        return Response({"user": UserSerializer(user).data, "token": token.key})


class LogoutView(APIView):
    permission_classes = [IsAuthenticatedApi]

    def post(self, request):
        Token.objects.filter(user=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    schema_serializer = UserSerializer
    permission_classes = [IsAuthenticatedApi]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        ser = UserSerializer(request.user, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        for field, value in ser.validated_data.items():
            setattr(request.user, field, value)
        request.user.save(update_fields=ser.validated_data.keys())
        return Response(ser.data)


class ChangePasswordView(APIView):
    schema_serializer = ChangePasswordSerializer
    permission_classes = [IsAuthenticatedApi]

    @transaction.atomic
    def post(self, request):
        user = User.objects.select_for_update().get(pk=request.user.pk)
        ser = ChangePasswordSerializer(data=request.data, context={"user": user})
        ser.is_valid(raise_exception=True)
        user.set_password(ser.validated_data["new_password"])
        user.save(update_fields=["password"])
        Token.objects.filter(user=user).delete()
        token = Token.objects.create(user=user)
        return Response({"user": UserSerializer(user).data, "token": token.key})


class AuthorProfileView(APIView):
    schema_serializer = AuthorProfileSerializer
    permission_classes = [IsAuthor]

    def _profile(self, user):
        profile, _ = AuthorProfile.objects.get_or_create(user=user, defaults={"pen_name": user.display_name})
        return profile

    def get(self, request):
        return Response(AuthorProfileSerializer(self._profile(request.user)).data)

    def patch(self, request):
        ser = AuthorProfileSerializer(self._profile(request.user), data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data)
