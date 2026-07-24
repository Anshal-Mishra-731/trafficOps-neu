#!/usr/bin/env python
# coding: utf-8

# In[2]:


get_ipython().system('pip install ultralytics opencv-python easyocr numpy')


# In[3]:


get_ipython().system('pip install onnx onnxslim onnxruntime')


# In[4]:


from ultralytics import YOLO
import cv2
import numpy as np
import matplotlib.pyplot as plt


# In[5]:


model = YOLO(r"C:\Users\ANSHAL MISHRA\Downloads\Germany_Pre-trained.pt")
model.export(format="onnx")


# In[51]:


img_path = r"C:\Users\ANSHAL MISHRA\Downloads\ambu2.jpg"
img = cv2.imread(img_path)


# In[53]:


results = model.predict(source=img, show=True, conf=0.60)
print(results[0])


# In[57]:


print(results[0].boxes)
status = 0
if len(results[0].boxes) != 0:  
            status = 1
print(status)


# In[59]:


r = results[0]
print(r.boxes)
im_bgr = r.plot()
im_rgb = cv2.cvtColor(im_bgr, cv2.COLOR_BGR2RGB)
plt.imshow(im_rgb)
plt.axis("off")
plt.show()


# In[ ]:




